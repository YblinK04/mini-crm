import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const MAX_DEALS_FOR_ANALYTICS = 10_000;
const UNKNOWN_SOURCE_LABEL = 'Не указан';

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user?.organizationId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const organizationId = session.user.organizationId;
  const { searchParams } = new URL(request.url);
  const period = searchParams.get('period') || 'week';

  const now = new Date();
  let startDate: Date | null = null;

  if (period === 'day') {
    startDate = new Date(now.setHours(0, 0, 0, 0));
  } else if (period === 'week') {
    const dayOfWeek = now.getDay();
    const diff = now.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1); // Понедельник
    startDate = new Date(now.setDate(diff));
    startDate.setHours(0, 0, 0, 0);
  } else if (period === 'month') {
    startDate = new Date(now.getFullYear(), now.getMonth(), 1);
  }

  try {
    const deals = await prisma.deal.findMany({
      where: {
        organizationId,
        archivedAt: null,
        ...(startDate && { createdAt: { gte: startDate } }),
      },
      select: { source: true, budget: true },
      take: MAX_DEALS_FOR_ANALYTICS,
    });

    const total = deals.length;

    if (total === 0) {
      return NextResponse.json(
        { total: 0, sources: [] },
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }

    const counts = new Map<string, { count: number; budget: number }>();
    for (const d of deals) {
      const key = d.source && d.source.trim() !== '' ? d.source : UNKNOWN_SOURCE_LABEL;
      const prev = counts.get(key) ?? { count: 0, budget: 0 };
      counts.set(key, {
        count: prev.count + 1,
        budget: prev.budget + d.budget,
      });
    }

    const sources = Array.from(counts.entries())
      .map(([source, { count, budget }]) => ({
        source,
        count,
        percentage: Math.round((count / total) * 100),
        totalBudget: budget / 100,
      }))
      .sort((a, b) => b.count - a.count);

    return NextResponse.json(
      { total, sources },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    console.error('[INBOX_ANALYTICS_ERROR]', error);
    return NextResponse.json(
      { error: 'Ошибка аналитики источников' },
      { status: 500 },
    );
  }
}