import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const PERIODS = {
  day: 24 * 60 * 60 * 1000,
  week: 7 * 24 * 60 * 60 * 1000,
  month: 30 * 24 * 60 * 60 * 1000,
} as const;

type PeriodKey = keyof typeof PERIODS;

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.organizationId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const periodParam = searchParams.get('period') ?? 'week';

  if (!(periodParam in PERIODS)) {
    return NextResponse.json(
      { error: 'Некорректный period. Используйте: day | week | month' },
      { status: 400 },
    );
  }

  const period = periodParam as PeriodKey;
  const since = new Date(Date.now() - PERIODS[period]);

  try {
    const organizationId = session.user.organizationId;

    const [inInboxNow, incomingInPeriod, totalCreatedInPeriod] = await Promise.all([
      prisma.deal.count({
        where: {
          organizationId,
          pipeline: { isInbox: true },
          archivedAt: null,
        },
      }),
      prisma.deal.count({
        where: {
          organizationId,
          pipeline: { isInbox: true },
          archivedAt: null,
          createdAt: { gte: since },
        },
      }),
      prisma.deal.count({
        where: {
          organizationId,
          archivedAt: null,
          createdAt: { gte: since },
        },
      }),
    ]);

    return NextResponse.json(
      {
        period,
        inInboxNow,
        incomingInPeriod,
        totalCreatedInPeriod,
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    console.error('[INBOX_STATS_ERROR]', error);
    return NextResponse.json({ error: 'Internal error' }, { status: 500 });
  }
}