import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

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
        where: { pipelineId, organizationId },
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
        where: { deal: { pipelineId, organizationId } },
        orderBy: { createdAt: 'desc' },
        take: 150,
        select: {
          id: true,
          content: true, 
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
        action: 'NOTE_ADDED', 
        metadata: null,
        createdAt: e.createdAt,
        user: e.user,
        source: 'manager' as const,
        content: e.content,
        deal: e.deal,
      })),
    ].sort((a, b) => {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    }).slice(0, 200);

    return NextResponse.json(
      { 
        pipeline: { id: pipeline.id, name: pipeline.name }, 
        events: unifiedEvents 
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    console.error('[PIPELINE_ACTIVITY_GET_ERROR]', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}