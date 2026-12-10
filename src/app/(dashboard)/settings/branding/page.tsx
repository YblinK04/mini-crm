import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { BrandingCard } from '@/components/settings/branding/BrandingCard';

export const metadata = { title: 'Брендирование' };

export default async function BrandingSettingsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect('/login');

  if (!['OWNER', 'ADMIN'].includes(session.user.role ?? '')) {
    redirect('/settings');
  }

  const organization = await prisma.organization.findUnique({
    where: { id: session.user.organizationId },
    select: {
      companyName: true,
      companyLogo: true,
    },
  });

  return (
    <div className="container max-w-2xl px-4 sm:px-6 py-8 space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">
          Брендирование
        </h1>
        <p className="text-sm text-muted-foreground">
          Название и логотип компании для публичных страниц (форма заявок, чат).
        </p>
      </div>

      <BrandingCard
        initialCompanyName={organization?.companyName}
        initialCompanyLogo={organization?.companyLogo}
      />
    </div>
  );
}