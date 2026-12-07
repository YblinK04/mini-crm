import { auth } from "@/lib/auth";
import { requireOwnerOrAdmin } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { logPipelineAudit } from "@/services/pipeline-audit.service";


export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  
  if (!session?.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const denied = requireOwnerOrAdmin(session);
  if (denied) return denied;

  const { id: dealId } = await params;
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get('mode');

  if (mode !== 'archive' && mode !== 'delete') {
    return NextResponse.json({ error: 'Укажите mode=archive или mode=delete' }, { status: 400 });
  }

  try {
    const deal = await prisma.deal.findFirst({
      where: { id: dealId, organizationId: session.user.organizationId },
      select: { id: true, title: true },
    });
    
    if (!deal) {
      return NextResponse.json({ error: 'Сделка не найдена' }, { status: 404 });
    }

    if (mode === 'delete') {
      await prisma.activityLog.deleteMany({ where: { dealId } });
    } else {
      await prisma.activityLog.updateMany({
        where: { dealId, archivedAt: null },
        data: { archivedAt: new Date() },
      });
    }

    const auditAction = mode === 'delete' 
      ? 'DEAL_HISTORY_DELETED' 
      : 'DEAL_HISTORY_ARCHIVED';

    await logPipelineAudit({
      organizationId: session.user.organizationId,
      userId: session.user.id,
      action: auditAction,
      metadata: { 
        dealId, 
        dealTitle: deal.title,
        mode,
        note: mode === 'delete' ? 'История сделки полностью удалена' : 'История сделки архивирована'
      },
    }).catch(err => console.error('[AUDIT_LOG_CLEAR_HISTORY_FAILED]', err));

    return NextResponse.json({ success: true, mode });
  } catch (error) {
    console.error('[CLEAR_DEAL_ACTIVITY_ERROR]', error);
    return NextResponse.json({ error: 'Ошибка очистки истории' }, { status: 500 });
  }
}