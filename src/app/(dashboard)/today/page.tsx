import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { TodayPageClient } from './TodayPageClient';// Импортируем новый файл

export const metadata = {
  title: 'Задачи',
};

export default async function TodayPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect(`/login?callbackUrl=${encodeURIComponent('/today')}`);
  }
  if (!session.user.organizationId) {
    redirect('/onboarding');
  }

  return <TodayPageClient />;
}