import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';

const DELIMITER = ';';
const MAX_EXPORT_LIMIT = 5000;

function escapeCsv(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return '';
  const str = String(val);
  if (str === '') return '';
  const needsQuotes = str.includes(DELIMITER) || str.includes('"') || str.includes('\n') || str.includes('\r');
  if (!needsQuotes) return str;
  return `"${str.replace(/"/g, '""')}"`;
}

function renderActionLabel(action: string, metadata: any): string {
  const meta = metadata ?? {};
  switch (action) {
    case 'PIPELINE_CREATED': return `Создана воронка «${meta.name ?? '—'}»`;
    case 'PIPELINE_DELETED': return `Удалена воронка «${meta.name ?? '—'}»`;
    case 'STAGE_CREATED': return `Создан этап «${meta.name ?? '—'}»`;
    case 'STAGE_UPDATED':
      if (meta.fromName && meta.toName && meta.fromName !== meta.toName) {
        return `Этап переименован: «${meta.fromName}» → «${meta.toName}»`;
      }
      return `Изменён этап «${meta.toName ?? meta.fromName ?? '—'}»`;
    case 'STAGE_DELETED': return `Удалён этап «${meta.name ?? '—'}»`;
    case 'NOTE':
    case 'NOTE_ADDED': return meta.content || 'Добавлена заметка';
    case 'DEAL_CREATED': return `Создана сделка «${meta.title ?? '—'}»`;
    case 'TITLE_CHANGED': return `Название: «${meta.from ?? '—'}» → «${meta.to ?? '—'}»`;
    case 'BUDGET_CHANGED': return `Бюджет: ${meta.from ?? 0} → ${meta.to ?? 0}`;
    case 'PRIORITY_CHANGED': return `Приоритет: ${meta.from ?? '—'} → ${meta.to ?? '—'}`;
    case 'STAGE_CHANGED': return `Сделка переведена: «${meta.fromName ?? '—'}» → «${meta.toName ?? '—'}»`;
    case 'TASK_CREATED': return `Создана задача: «${meta.taskTitle ?? '—'}»`;
    case 'TASK_COMPLETED': return `Задача выполнена: «${meta.taskTitle ?? '—'}»`;
    case 'TASK_DELETED': return `Задача удалена: «${meta.taskTitle ?? '—'}»`;
    default: return action;
  }
}

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.organizationId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id: pipelineId } = await params;

  try {
    const pipeline = await prisma.pipeline.findFirst({
      where: { id: pipelineId, organizationId: session.user.organizationId },
      select: { id: true, name: true },
    });

    if (!pipeline) {
      return NextResponse.json({ error: 'Pipeline not found' }, { status: 404 });
    }

    const events = await prisma.auditLog.findMany({
      where: {
        organizationId: session.user.organizationId,
        pipelineId,
      },
      orderBy: { createdAt: 'desc' },
      take: MAX_EXPORT_LIMIT,
      include: {
        user: { select: { name: true, email: true, role: true } },
      },
    });

    const dealEvents = await prisma.activityLog.findMany({
      where: {
        deal: { pipelineId, organizationId: session.user.organizationId },
      },
      orderBy: { createdAt: 'desc' },
      take: MAX_EXPORT_LIMIT,
      include: {
        user: { select: { name: true, email: true, role: true } },
        deal: { select: { title: true } },
      },
    });

    const allEvents = [
      ...events.map((e) => ({
        id: e.id,
        createdAt: e.createdAt,
        userName: e.user?.name || e.user?.email || 'Система',
        userRole: e.user?.role || 'UNKNOWN',
        category: 'Воронка',
        content: renderActionLabel(e.action, e.metadata),
        dealTitle: '',
      })),
      ...dealEvents.map((e) => ({
        id: e.id,
        createdAt: e.createdAt,
        userName: e.user?.name || e.user?.email || 'Система',
        userRole: e.user?.role || 'UNKNOWN',
        category: 'Сделка',
        content: e.content || renderActionLabel(e.type, e.metadata),
        dealTitle: e.deal?.title || '',
      })),
    ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    const headers = ['Дата', 'Категория', 'Пользователь', 'Роль', 'Сделка', 'Событие'];
    const rows = allEvents.map((e) => [
      escapeCsv(format(new Date(e.createdAt), 'dd.MM.yyyy HH:mm:ss', { locale: ru })),
      escapeCsv(e.category),
      escapeCsv(e.userName),
      escapeCsv(e.userRole),
      escapeCsv(e.dealTitle),
      escapeCsv(e.content),
    ]);

    const csvContent = [headers.join(DELIMITER), ...rows.map((r) => r.join(DELIMITER))].join('\r\n');

    const buffer = Buffer.concat([
      Buffer.from([0xff, 0xfe]),
      Buffer.from(csvContent, 'utf16le'),
    ]);

    const fileName = `pipeline-history-${pipeline.name.replace(/[^a-zA-Zа-яА-Я0-9]/g, '_')}-${format(new Date(), 'yyyy-MM-dd')}.csv`;

    return new NextResponse(buffer, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-16le',
        'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
      },
    });
  } catch (error) {
    console.error('[EXPORT_PIPELINE_ACTIVITY_ERROR]', error);
    return NextResponse.json({ error: 'Ошибка экспорта' }, { status: 500 });
  }
}