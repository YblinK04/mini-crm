import { redirect } from 'next/navigation';
import { Suspense } from 'react';
import { Inbox } from 'lucide-react';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { InboxList } from '@/components/inbox/inbox-list';
import { InboxAnalytics } from '@/components/inbox/InboxAnalytics';

export const metadata = { title: 'Входящие' };


function InboxSkeleton() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="h-24 bg-muted rounded-xl" />
      <div className="space-y-2">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-16 bg-muted rounded-xl" />
        ))}
      </div>
    </div>
  );
}

export default async function InboxPipelinePage() {
  const session = await auth();

  if (!session?.user?.id || !session.user.organizationId) {
    redirect(`/login?callbackUrl=${encodeURIComponent('/inbox-pipeline')}`);
  }

  const org = await prisma.organization.findUnique({
    where: { id: session.user.organizationId },
    select: { isActive: true },
  });

  if (!org?.isActive) {
    redirect('/');
  }

  return (
    <div className="container max-w-3xl px-4 sm:px-6 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <Inbox className="h-6 w-6 text-primary" aria-hidden="true" />
          Входящие
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Новые заявки из всех каналов. Переместите в нужную воронку.
        </p>
      </div>

      <Suspense fallback={<InboxSkeleton />}>
        <InboxAnalytics />
        <InboxList />
      </Suspense>
    </div>
  );
}