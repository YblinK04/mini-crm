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

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.organizationId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id: dealId } = await params;
  const { searchParams } = new URL(req.url);
  const includeArchived = searchParams.get('includeArchived') === 'true';

  try {
    const activities = await prisma.activityLog.findMany({
      where: {
        dealId,
        deal: { 
          organizationId: session.user.organizationId,
          ...(includeArchived ? {} : { archivedAt: null }),
        },
      },
      orderBy: { createdAt: 'desc' },
      take: MAX_EXPORT_LIMIT, 
      include: { 
        user: { select: { name: true, email: true, role: true } } 
      },
    });

    const headers = ['Дата', 'Тип', 'Пользователь', 'Роль', 'Содержание'];
    
    const rows = activities.map((a) => [
      escapeCsv(format(new Date(a.createdAt), 'dd.MM.yyyy HH:mm:ss', { locale: ru })),
      escapeCsv(a.type || 'UNKNOWN'),
      escapeCsv(a.user?.name || a.user?.email || 'Система'),
      escapeCsv(a.user?.role || 'UNKNOWN'),
      escapeCsv(a.content),
    ]);

    const csvContent = [headers.join(DELIMITER), ...rows.map(r => r.join(DELIMITER))].join('\r\n');
    
    const buffer = Buffer.concat([
      Buffer.from([0xff, 0xfe]),
      Buffer.from(csvContent, 'utf16le'),
    ]);

    return new NextResponse(buffer, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-16le',
        'Content-Disposition': `attachment; filename="deal-history-${dealId}-${format(new Date(), 'yyyy-MM-dd')}.csv"`,
      },
    });
  } catch (error) {
    console.error('[EXPORT_DEAL_ACTIVITY_ERROR]', error);
    return NextResponse.json({ error: 'Ошибка экспорта истории' }, { status: 500 });
  }
}