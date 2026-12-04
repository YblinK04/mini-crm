import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { auth } from '@/lib/auth';

const sumBudgetRub = (deals: { budget: number }[]): number =>
  deals.reduce((sum, d) => sum + d.budget, 0) / 100;

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.organizationId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id: pipelineId } = await params;
  const organizationId = session.user.organizationId;

  const { searchParams } = new URL(req.url);
  const from = searchParams.get('from') || null;
  const to = searchParams.get('to') || null;

  try {
    const stages = await prisma.stage.findMany({
      where: { pipelineId, pipeline: { organizationId } },
      orderBy: { order: 'asc' },
    });

    if (stages.length === 0) {
      return NextResponse.json({ error: 'Воронка пуста' }, { status: 404 });
    }

    const finalStage = stages[stages.length - 1];

    const deals = await prisma.deal.findMany({
      where: {
        pipelineId,
        organizationId,
        archivedAt: null,
        ...(from && { createdAt: { gte: new Date(from) } }),
        ...(to && { createdAt: { lte: new Date(to) } }),
      },
      select: {
        id: true,
        stageId: true,
        budget: true,
        channel: true,
      },
    });

    const totalDeals = deals.length;

    const dealsByStage = new Map<string, typeof deals>();
    const dealsByChannel = new Map<string | null, typeof deals>();

    for (const deal of deals) {
      const stageDeals = dealsByStage.get(deal.stageId) ?? [];
      stageDeals.push(deal);
      dealsByStage.set(deal.stageId, stageDeals);

      const channelDeals = dealsByChannel.get(deal.channel) ?? [];
      channelDeals.push(deal);
      dealsByChannel.set(deal.channel, channelDeals);
    }

    const stageStats = stages.map((stage) => {
      const stageDeals = dealsByStage.get(stage.id) ?? [];
      const count = stageDeals.length;
      return {
        id: stage.id,
        name: stage.name,
        order: stage.order,
        count,
        totalBudget: sumBudgetRub(stageDeals),
        percentage: totalDeals > 0 ? Math.round((count / totalDeals) * 100) : 0,
      };
    });

    const channelStats = [...dealsByChannel.entries()]
      .map(([channel, chDeals]) => {
        const totalInChannel = chDeals.length;
        const successInChannel = chDeals.filter((d) => d.stageId === finalStage.id).length;
        return {
          channel: channel ?? 'NOT_SPECIFIED',
          total: totalInChannel,
          success: successInChannel,
          conversion: totalInChannel > 0 ? Math.round((successInChannel / totalInChannel) * 100) : 0,
          totalBudget: sumBudgetRub(chDeals),
        };
      })
      .filter((c) => c.total > 0);

    const successDeals = deals.filter((d) => d.stageId === finalStage.id);
    const successCount = successDeals.length;
    const successBudget = sumBudgetRub(successDeals);
    const avgCheck = successCount > 0 ? successBudget / successCount : 0;

    const bestChannel = channelStats.reduce<null | (typeof channelStats)[number]>(
      (max, current) => (current.conversion > (max?.conversion ?? -1) ? current : max),
      null,
    );

    const lostDeals = totalDeals - successCount;

    return NextResponse.json({
      totalDeals,
      successCount,
      successBudget,
      avgCheck,
      lostDeals,
      finalStageName: finalStage.name,
      stages: stageStats,
      channels: channelStats,
      bestChannel,
    });
  } catch (error) {
    console.error('[PIPELINE_ANALYTICS_ERROR]', error);
    return NextResponse.json({ error: 'Ошибка аналитики' }, { status: 500 });
  }
}