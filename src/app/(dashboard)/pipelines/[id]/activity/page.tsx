import { redirect } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { Button } from '@/components/ui/button';
import { PipelineActivityView } from '@/components/kanban/activity/PipelineActivityView';
import type { Metadata } from 'next';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id: pipelineId } = await params;
  const session = await auth();
  
  if (session?.user?.organizationId) {
    const pipeline = await prisma.pipeline.findFirst({
      where: { id: pipelineId, organizationId: session.user.organizationId },
      select: { name: true },
    });
    if (pipeline) {
      return { title: `История: ${pipeline.name}` };
    }
  }
  return { title: 'История воронки' };
}

export default async function PipelineActivityPage({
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
    where: { id: pipelineId, organizationId: session.user.organizationId },
    select: { id: true, name: true },
  });
  
  if (!pipeline) {
    redirect('/pipelines');
  }

  return (
    <div className="container max-w-4xl py-8 space-y-6">
      <div className="flex items-center gap-3">
        <Button asChild variant="ghost" size="sm">
          <Link href={`/pipelines/${pipelineId}`}>
            <ArrowLeft className="h-4 w-4 mr-2" aria-hidden="true" />
            К доске
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">История</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Воронка: {pipeline.name}
          </p>
        </div>
      </div>

      <PipelineActivityView pipelineId={pipelineId} />
    </div>
  );
}