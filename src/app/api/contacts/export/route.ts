import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const DELIMITER = ';';

function escapeCsv(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return '';

  const str = String(val);

  if (str === '') return '';

  const needsQuotes =
    str.includes(DELIMITER) ||
    str.includes('"') ||
    str.includes('\n') ||
    str.includes('\r');

  if (!needsQuotes) return str;

  return `"${str.replace(/"/g, '""')}"`;
}

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.organizationId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const contacts = await prisma.contact.findMany({
      where: { organizationId: session.user.organizationId },
      include: { company: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
    });

    const headers = [
      'Имя',
      'Фамилия',
      'Телефон',
      'Email',
      'Компания',
      'Источник',
      'Дата добавления',
    ];

    const rows = contacts.map((c) => {
      let source = 'Вручную';
      if (c.telegramUsername?.startsWith('web:')) source = 'Веб-чат (PWA)';
      else if (c.telegramChatId || c.telegramUsername) source = 'Telegram';
      else if (c.maxUserId) source = 'MAX';

      return [
        escapeCsv(c.firstName),
        escapeCsv(c.lastName),
        escapeCsv(c.phone),
        escapeCsv(c.email),
        escapeCsv(c.company?.name),
        escapeCsv(source),
        escapeCsv(c.createdAt.toLocaleDateString('ru-RU')),
      ].join(DELIMITER);
    });

    const csvContent = [
      headers.map(escapeCsv).join(DELIMITER),
      ...rows,
    ].join('\r\n');

    const bom = Buffer.from([0xff, 0xfe]);
    const body = Buffer.from(csvContent, 'utf16le');
    const buffer = Buffer.concat([bom, body]);

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-16le',
        'Content-Disposition': `attachment; filename="contacts_${new Date().toISOString().split('T')[0]}.csv"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    console.error('[CONTACTS_EXPORT_ERROR]', error);
    return NextResponse.json(
      { error: 'Ошибка при экспорте контактов' },
      { status: 500 },
    );
  }
}