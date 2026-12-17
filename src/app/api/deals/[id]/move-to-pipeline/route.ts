import { NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { events } from '@/lib/events';
import { logDealActivity } from '@/services/activity.service';

const MoveSchema = z.object({
  pipelineId: z.string().cuid(),
  newOrder: z.number().int().nonnegative().optional(), 
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const session = await auth();
  if (!session?.user?.organizationId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id: dealId } = await params;
  const body = await request.json().catch(() => null);
  const parsed = MoveSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: 'Некорректный pipelineId' }, { status: 422 });
  }

  try {
    const [deal, targetPipeline] = await Promise.all([
      prisma.deal.findFirst({
        where: { id: dealId, organizationId: session.user.organizationId },
        select: { id: true, title: true, stageId: true },
      }),
      prisma.pipeline.findFirst({
        where: {
          id: parsed.data.pipelineId,
          organizationId: session.user.organizationId,
        },
        include: {
          stages: { orderBy: { order: 'asc' }, take: 1 },
        },
      }),
    ]);

    if (!deal) {
      return NextResponse.json({ error: 'Сделка не найдена' }, { status: 404 });
    }
    if (!targetPipeline || targetPipeline.stages.length === 0) {
      return NextResponse.json({ error: 'Воронка не найдена или пуста' }, { status: 404 });
    }

    const firstStage = targetPipeline.stages[0];
    const oldStageId = deal.stageId;

    const targetOrder = parsed.data.newOrder ?? 0;

    const updated = await prisma.$transaction(async (tx) => {
      if (targetOrder >= 0) {
        await tx.deal.updateMany({
          where: {
            stageId: firstStage.id,
            pipelineId: targetPipeline.id,
            organizationId: session.user.organizationId,
            order: { gte: targetOrder },
          },
          data: { order: { increment: 1 } },
        });
      }

      return tx.deal.update({
        where: { id: dealId },
        data: {
          pipelineId: targetPipeline.id,
          stageId: firstStage.id,
          order: targetOrder, 
          stageEnteredAt: new Date(),
        },
      });
    });

    await logDealActivity({
      dealId: updated.id,
      userId: session.user.id,
      type: 'STAGE_CHANGED',
      content: `Переведена в воронку «${targetPipeline.name}», этап «${firstStage.name}»`,
      metadata: {
        field: 'pipeline',
        toPipelineId: targetPipeline.id,
        toPipelineName: targetPipeline.name,
        toStageId: firstStage.id,
        toStageName: firstStage.name,
      },
    });

    try {
      await events.emit('deal.stageChanged', {
        deal: {
          id: updated.id,
          title: updated.title,
          stageId: updated.stageId,
          organizationId: updated.organizationId,
        },
        oldStageId,
        newStageId: firstStage.id,
        organizationId: session.user.organizationId,
        userId: session.user.id,
      });
    } catch (err) {
      console.error('[MOVE_PIPELINE_EMIT_ERROR]', err);
    }

    return NextResponse.json({
      ok: true,
      pipeline: { id: targetPipeline.id, name: targetPipeline.name },
    });
  } catch (error) {
    console.error('[MOVE_TO_PIPELINE_ERROR]', error);
    return NextResponse.json({ error: 'Не удалось переместить' }, { status: 500 });
  }
}