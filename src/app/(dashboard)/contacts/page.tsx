import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { ContactsList } from '@/components/contacts/contacts-list';
import { Button } from '@/components/ui/button';
import { Download } from 'lucide-react';

export const metadata = {
  title: 'Клиенты',
};

const MAX_CONTACTS = 200;

export default async function ContactsPage() {
  const session = await auth();
  if (!session?.user?.id || !session.user.organizationId) {
    redirect(`/login?callbackUrl=${encodeURIComponent('/contacts')}`);
  }

  const { organizationId } = session.user;

  const contacts = await prisma.contact.findMany({
    where: { organizationId },
    orderBy: { createdAt: 'desc' },
    take: MAX_CONTACTS,
    select: {
      id: true,
      firstName: true,
      lastName: true,
      phone: true,
      email: true,
      telegramUsername: true,
      createdAt: true,
      updatedAt: true,
      _count: { select: { deals: true } },
    },
  });

  return (
    <div className="container max-w-5xl py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Клиенты</h1>
          <p className="text-sm text-muted-foreground">
            База контактов вашей организации.
          </p>
        </div>
        
        <Button asChild variant="outline" className="gap-2 shrink-0">
          <a href="/api/contacts/export" download>
            <Download className="h-4 w-4" />
            Экспорт в CSV
          </a>
        </Button>
      </div>

      <ContactsList initialContacts={contacts} />
    </div>
  );
}