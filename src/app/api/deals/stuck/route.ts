import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { STUCK_THRESHOLD_MS, daysStuck } from '@/lib/stuck-deals';

const MAX_STUCK_DEALS = 500;

export async function GET() {
  const session = await auth();
  if (!session?.user?.organizationId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const organizationId = session.user.organizationId;
  const thresholdDate = new Date(Date.now() - STUCK_THRESHOLD_MS);

  try {
    const pipelines = await prisma.pipeline.findMany({
      where: { organizationId },
      select: {
        id: true,
        isInbox: true,
        stages: {
          orderBy: { order: 'desc' },
          take: 1,
          select: { order: true },
        },
      },
    });

    const maxOrderByPipeline = new Map<string, number>(
      pipelines.map((p) => [p.id, p.stages[0]?.order ?? 0]),
    );

    const candidates = await prisma.deal.findMany({
      where: {
        organizationId,
        archivedAt: null,
        stageEnteredAt: { lt: thresholdDate },
      },
      select: {
        id: true,
        title: true,
        budget: true,
        priority: true,
        pipelineId: true,
        stageEnteredAt: true,
        stage: {
          select: { id: true, name: true, order: true },
        },
        pipeline: {
          select: { id: true, name: true, isInbox: true },
        },
        contacts: {
          take: 1,
          select: { firstName: true, lastName: true },
        },
      },
      orderBy: { stageEnteredAt: 'asc' },
      take: MAX_STUCK_DEALS,
    });

    const stuck = candidates.filter((d) => {
      if (d.pipeline.isInbox) return true;

      const maxOrder = maxOrderByPipeline.get(d.pipelineId) ?? 0;
      return d.stage.order !== maxOrder;
    });

    const items = stuck.map((d) => {
      const contact = d.contacts[0];
      const contactName = contact
        ? [contact.firstName, contact.lastName].filter(Boolean).join(' ') || null
        : null;

      return {
        id: d.id,
        title: d.title,
        budget: d.budget,
        priority: d.priority,
        pipelineId: d.pipelineId,
        pipelineName: d.pipeline.name,
        isInbox: d.pipeline.isInbox,
        stageId: d.stage.id,
        stageName: d.stage.name,
        stageEnteredAt: d.stageEnteredAt,
        daysStuck: daysStuck(d.stageEnteredAt), 
        contactName,
      };
    });

    return NextResponse.json(
      { count: items.length, deals: items },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    console.error('[STUCK_DEALS_ERROR]', error);
    return NextResponse.json(
      { error: 'Ошибка получения зависших сделок' },
      { status: 500 },
    );
  }
}