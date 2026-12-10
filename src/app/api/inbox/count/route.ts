import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

export async function GET() {
  const session = await auth();
  if (!session?.user?.organizationId) {
    return NextResponse.json({ count: 0 });
  }

  try {
    const deals = await prisma.deal.findMany({
      where: {
        organizationId: session.user.organizationId,
        archivedAt: null,
        messages: {
          some: {},
        },
      },
      select: {
        id: true,
        messages: {
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: 1,
          select: {
            direction: true,
            isAutoReply: true, 
          },
        },
      },
    });

    const count = deals.filter((deal) => {
      const lastMessage = deal.messages[0];
      if (!lastMessage) return false;
      
      if (lastMessage.direction === 'IN') return true;
      
      if (lastMessage.direction === 'OUT' && lastMessage.isAutoReply) return true;
      
      return false;
    }).length;

    return NextResponse.json({ count });
  } catch (error) {
    console.error('[INBOX_COUNT_ERROR]', error);
    return NextResponse.json({ count: 0 });
  }
}