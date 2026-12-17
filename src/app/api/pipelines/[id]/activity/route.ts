import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { requireOwnerOrAdmin } from '@/lib/auth-helpers';
import { prisma } from '@/lib/prisma';
import { logPipelineAudit } from '@/services/pipeline-audit.service';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.organizationId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id: pipelineId } = await params;
  const organizationId = session.user.organizationId;

  try {
    const pipeline = await prisma.pipeline.findFirst({
      where: { id: pipelineId, organizationId },
      select: { id: true, name: true },
    });
    if (!pipeline) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const [pipelineEvents, managerNotes] = await Promise.all([
      prisma.auditLog.findMany({
        where: { pipelineId, organizationId, archivedAt: null },
        orderBy: { createdAt: 'desc' },
        take: 150,
        select: {
          id: true,
          action: true,
          metadata: true,
          createdAt: true,
          user: { select: { id: true, name: true, email: true, role: true } },
        },
      }),

      prisma.activityLog.findMany({
        where: { deal: { pipelineId, organizationId, archivedAt: null } },
        orderBy: { createdAt: 'desc' },
        take: 150,
        select: {
          id: true,
          type: true,        
          content: true,
          metadata: true,    
          createdAt: true,
          user: { select: { id: true, name: true, email: true, role: true } },
          deal: { select: { id: true, title: true } },
        },
      }),
    ]);

    const unifiedEvents = [
      ...pipelineEvents.map((e) => ({
        ...e,
        source: 'system' as const,
        content: null,
        deal: null,
      })),
      ...managerNotes.map((e) => ({
        id: e.id,
        action: e.type,
        metadata: e.metadata,
        createdAt: e.createdAt,
        user: e.user,
        source: 'manager' as const,
        content: e.content,
        deal: e.deal,
      })),
    ]
      .sort((a, b) => {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      })
      .slice(0, 200);

    return NextResponse.json(
      {
        pipeline: { id: pipeline.id, name: pipeline.name },
        events: unifiedEvents,
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    console.error('[PIPELINE_ACTIVITY_GET_ERROR]', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();

  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const denied = requireOwnerOrAdmin(session);
  if (denied) return denied;

  const { id: pipelineId } = await params;
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get('mode');

  if (mode !== 'archive' && mode !== 'delete') {
    return NextResponse.json({ error: 'Укажите mode=archive или mode=delete' }, { status: 400 });
  }

  try {
    const pipeline = await prisma.pipeline.findFirst({
      where: { id: pipelineId, organizationId: session.user.organizationId },
      select: { id: true, name: true },
    });

    if (!pipeline) {
      return NextResponse.json({ error: 'Воронка не найдена' }, { status: 404 });
    }

    if (mode === 'delete') {
      await prisma.$transaction([
        prisma.auditLog.deleteMany({
          where: { pipelineId, organizationId: session.user.organizationId },
        }),
        prisma.activityLog.deleteMany({
          where: {
            deal: { pipelineId, organizationId: session.user.organizationId },
          },
        }),
      ]);
    } else {
      await prisma.$transaction([
        prisma.auditLog.updateMany({
          where: { pipelineId, organizationId: session.user.organizationId, archivedAt: null },
          data: { archivedAt: new Date() },
        }),
        prisma.activityLog.updateMany({
          where: {
            deal: { pipelineId, organizationId: session.user.organizationId },
            archivedAt: null,
          },
          data: { archivedAt: new Date() },
        }),
      ]);
    }

    const auditAction = mode === 'delete' ? 'DEAL_HISTORY_DELETED' : 'DEAL_HISTORY_ARCHIVED';

    await logPipelineAudit({
      organizationId: session.user.organizationId,
      userId: session.user.id,
      pipelineId,
      action: auditAction,
      metadata: {
        pipelineName: pipeline.name,
        mode,
        note: mode === 'delete' ? 'История воронки полностью удалена' : 'История воронки архивирована',
      },
    }).catch((err) => console.error('[AUDIT_LOG_CLEAR_PIPELINE_HISTORY_FAILED]', err));

    return NextResponse.json({ success: true, mode });
  } catch (error) {
    console.error('[CLEAR_PIPELINE_ACTIVITY_ERROR]', error);
    return NextResponse.json({ error: 'Ошибка очистки истории' }, { status: 500 });
  }
}