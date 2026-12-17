import { notFound, redirect } from 'next/navigation';
import Link from 'next/link';
import { BarChart3, History } from 'lucide-react';
import { auth } from '@/lib/auth';
import { pipelineService } from '@/services/pipeline.service';
import { Button } from '@/components/ui/button';
import KanbanBoard from '@/components/kanban/kanban-board';
import { PipelineNotFoundError } from '@/lib/errors';
import type { Metadata } from 'next';
import type { SerializedPipelineDataDTO } from '@/components/kanban/types/types';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id: pipelineId } = await params;
  const session = await auth();
  
  if (session?.user?.organizationId) {
    try {
      const pipelineData = await pipelineService.getPipelineData(
        pipelineId,
        session.user.organizationId,
      );
      if (pipelineData) {
        return { title: `Воронка: ${pipelineData.name}` };
      }
    } catch {
    }
  }
  return { title: 'Воронка продаж' };
}

interface PipelinePageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ openDeal?: string }>;
}

export default async function PipelinesPage({
  params,
  searchParams,
}: PipelinePageProps) {
  const session = await auth();
  if (!session?.user) {
    redirect('/login');
  }

  const { organizationId } = session.user;
  if (!organizationId) {
    redirect('/onboarding');
  }

  const resolvedParams = await params;
  const pipelineId = resolvedParams.id;

  const resolvedSearchParams = await searchParams;
  const openDeal = resolvedSearchParams.openDeal;

  if (!pipelineId) {
    notFound();
  }

  try {
    const pipelineData = await pipelineService.getPipelineData(
      pipelineId,
      organizationId,
    );

    if (!pipelineData) {
      notFound();
    }

    const serializedPipeline: SerializedPipelineDataDTO = {
      id: pipelineData.id,
      name: pipelineData.name,
      organizationId: pipelineData.organizationId,
      isInbox: pipelineData.isInbox,
      createdAt: pipelineData.createdAt.toISOString(),
      updatedAt: pipelineData.updatedAt.toISOString(),
      stages: pipelineData.stages.map((stage, index, arr) => ({
        id: stage.id,
        name: stage.name,
        color: stage.color ?? '#3b82f6',
        isInbox: stage.isInbox,
        order: stage.order,
        isFinal: index === arr.length - 1,
        pipelineId: stage.pipelineId,
        totalBudget: stage.totalBudget,
        autoTaskTitle: stage.autoTaskTitle,
        autoTaskDays: stage.autoTaskDays,
        createdAt: stage.createdAt.toISOString(),
        updatedAt: stage.updatedAt.toISOString(),
        deals: stage.deals.map((deal) => ({
          id: deal.id,
          title: deal.title,
          description: deal.description,
          budget: deal.budget,
          priority: deal.priority as string,
          order: deal.order,
          closeDate: deal.closeDate ? deal.closeDate.toISOString() : null,
          pipelineId: deal.pipelineId,
          stageId: deal.stageId,
          stageEnteredAt: deal.stageEnteredAt
            ? deal.stageEnteredAt.toISOString()
            : new Date().toISOString(),
          assigneeId: deal.assigneeId,
          companyId: deal.companyId,
          channel: deal.channel,
          organizationId: deal.organizationId,
          chatClosedAt: deal.chatClosedAt
            ? deal.chatClosedAt.toISOString()
            : null,
          customFields: deal.customFields as Record<string, string>,
          createdAt: deal.createdAt.toISOString(),
          updatedAt: deal.updatedAt.toISOString(),
          company: deal.company ? { name: deal.company.name } : null,
          assignee: deal.assignee
            ? {
                id: deal.assignee.id,
                name: deal.assignee.name,
                email: deal.assignee.email,
                image: deal.assignee.image,
              }
            : null,
          contacts: deal.contacts.map((c) => ({
            id: c.id,
            firstName: c.firstName,
            phone: c.phone,
            blockedAt: c.blockedAt
              ? typeof c.blockedAt === 'string'
                ? c.blockedAt
                : c.blockedAt.toISOString()
              : null,
          })),
        })),
      })),
    };

    return (
      <div className="h-full flex flex-col space-y-4 overflow-hidden animate-in fade-in duration-200">
        <div className="flex items-center justify-between shrink-0 select-none px-4 md:px-6 pt-4">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              Воронка:{' '}
              <span className="text-primary">{serializedPipeline.name}</span>
            </h1>
            <p className="text-xs text-muted-foreground mt-0.5">
              Управление лидами и коммерческими сделками
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm" className="gap-2">
              <Link href={`/pipelines/${pipelineId}/activity`}>
                <History className="h-4 w-4" />
                <span className="hidden sm:inline">История</span>
              </Link>
            </Button>

            <Button asChild variant="outline" size="sm" className="gap-2">
              <Link href={`/pipelines/${pipelineId}/analytics`}>
                <BarChart3 className="h-4 w-4" />
                <span className="hidden sm:inline">Аналитика</span>
              </Link>
            </Button>
          </div>
        </div>

        <div className="flex-1 min-h-0 relative px-4 md:px-6 pb-4">
          <KanbanBoard
            initialData={serializedPipeline}
            initialOpenDealId={openDeal}
          />
        </div>
      </div>
    );
  } catch (error) {
    if (error instanceof PipelineNotFoundError) {
      console.info(`[CRM_PIPELINE_REDIRECT] Воронка ${pipelineId} не найдена, редирект на дашборд`);
      redirect('/dashboard');
    }

    console.error(
      `[CRM_PIPELINES_ROUTE_CRITICAL_ERROR] Ошибка загрузки воронки ${pipelineId}:`,
      error,
    );

    notFound();
  }
}