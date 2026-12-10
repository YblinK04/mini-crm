import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function DELETE() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const result = await prisma.notification.deleteMany({
      where: {
        userId: session.user.id,
      },
    });

    console.log(`[NOTIFICATIONS_CLEAR] Удалено ${result.count} уведомлений для пользователя ${session.user.id}`);

    return NextResponse.json({ 
      success: true, 
      deletedCount: result.count 
    });
  } catch (error) {
    console.error('[NOTIFICATIONS_CLEAR_ERROR]', error);
    return NextResponse.json({ error: 'Ошибка при очистке уведомлений' }, { status: 500 });
  }
}