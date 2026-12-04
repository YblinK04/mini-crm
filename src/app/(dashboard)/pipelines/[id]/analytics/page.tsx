import { redirect, notFound } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { Button } from '@/components/ui/button';
import { PipelineAnalytics } from '@/components/kanban/PipelineAnalytics';
import type { Metadata } from 'next';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const session = await auth();
  if (!session?.user?.organizationId) {
    return { title: 'Аналитика воронки' };
  }

  const { id: pipelineId } = await params;
  const pipeline = await prisma.pipeline.findFirst({
    where: { id: pipelineId, organizationId: session.user.organizationId },
    select: { name: true },
  });

  return {
    title: pipeline ? `Аналитика: ${pipeline.name}` : 'Аналитика воронки',
  };
}

export default async function PipelineAnalyticsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id || !session.user.organizationId) {
    redirect(`/login?callbackUrl=${encodeURIComponent('/pipelines')}`);
  }

  const { id: pipelineId } = await params;

  const pipeline = await prisma.pipeline.findFirst({
    where: {
      id: pipelineId,
      organizationId: session.user.organizationId,
    },
    select: { id: true, name: true },
  });

  if (!pipeline) {
    notFound();
  }

  return (
    <div className="container max-w-6xl py-8 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button asChild variant="ghost" size="sm">
            <Link href={`/pipelines/${pipelineId}`}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              К доске
            </Link>
          </Button>
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              Аналитика: {pipeline.name}
            </h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Конверсия по этапам, каналам и деньгам
            </p>
          </div>
        </div>
      </div>

      <PipelineAnalytics pipelineId={pipelineId} />
    </div>
  );
}