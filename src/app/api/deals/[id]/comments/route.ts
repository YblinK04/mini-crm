import { auth } from "@/lib/auth";
import { requireOwnerOrAdmin } from "@/lib/auth-helpers";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { logPipelineAudit } from "@/services/pipeline-audit.service";

type CommentContext = {
  params: Promise<{ id: string }>;
};

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.organizationId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id: dealId } = await params;

  try {
    const deal = await prisma.deal.findFirst({
      where: { id: dealId, organizationId: session.user.organizationId },
      select: { id: true },
    });
    
    if (!deal) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const activities = await prisma.activityLog.findMany({
      where: { dealId, archivedAt: null, },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        type: true, 
        content: true,
        metadata: true,
        createdAt: true,
        user: {
          select: { id: true, name: true, email: true, role: true },
        },
      },
    });

    return NextResponse.json({ activities });
  } catch (error) {
    console.error('[DEAL_ACTIVITY_GET_ERROR]', error);
    return NextResponse.json({ error: 'Failed' }, { status: 500 });
  }
}

export const POST = auth(async (req, ctx) => {
  const userId = req.auth?.user?.id;
  const organizationId = req.auth?.user?.organizationId;

  if (!userId || !organizationId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id: dealId } = await (ctx as CommentContext).params;
    const body = await req.json();
    const content = body?.content;

    if (!content || !content.trim()) {
      return NextResponse.json({ error: "Текст заметки пуст" }, { status: 400 });
    }

    const existingDeal = await prisma.deal.findFirst({
      where: {
        id: dealId,
        organizationId, 
      },
    });

    if (!existingDeal) {
      return NextResponse.json({ error: "Сделка не найдена или доступ ограничен" }, { status: 404 });
    }

    const newLog = await prisma.activityLog.create({
      data: {
        dealId,
        userId,
        type: 'NOTE',
        content: content.trim(),
      },
    });

    return NextResponse.json(newLog, { status: 201 });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Ошибка сервера";
    console.error(` [CRM_API_COMMENT_CREATE_FAILED]`, message);
    return NextResponse.json({ error: "Не удалось сохранить заметку" }, { status: 500 });
  }
});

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