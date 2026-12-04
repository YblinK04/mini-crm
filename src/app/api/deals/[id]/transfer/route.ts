import { NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { events } from '@/lib/events';

const TransferSchema = z.object({
  newChannel: z.enum(['TELEGRAM', 'WHATSAPP', 'PHONE', 'MEETING', 'CRM_CHAT']),
  contactHandle: z.string().optional(),
});

const CHANNEL_LABELS: Record<string, string> = {
  TELEGRAM: 'Telegram',
  WHATSAPP: 'WhatsApp',
  PHONE: 'телефон',
  MEETING: 'личную встречу',
  CRM_CHAT: 'внутренний чат',
};

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.organizationId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id: dealId } = await params;
  const body = await req.json().catch(() => null);
  const parsed = TransferSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Некорректные данные' },
      { status: 400 },
    );
  }

  const { newChannel } = parsed.data;
  const organizationId = session.user.organizationId;

  try {
    const deal = await prisma.deal.findFirst({
      where: { id: dealId, organizationId },
      include: { contacts: { take: 1 } },
    });

    if (!deal) {
      return NextResponse.json({ error: 'Сделка не найдена' }, { status: 404 });
    }

    const contact = deal.contacts[0];
    const channelLabel = CHANNEL_LABELS[newChannel] ?? newChannel;

    const updatedDeal = await prisma.deal.update({
      where: { id: dealId, organizationId },
      data: { channel: newChannel },
    });

    if (contact) {
      await prisma.message.create({
        data: {
          organizationId,
          contactId: contact.id,
          dealId: deal.id,
          channel: newChannel,
          direction: 'OUT',
          externalChatId: deal.publicToken || 'unknown',
          externalMessageId: `transfer_${crypto.randomUUID()}`,
          content: `Контакт переведён в ${channelLabel}. Вы можете продолжать общение через внутренний чат.`,
          rawPayload: { systemType: 'channel_transfer', newChannel },
        },
      });
    }

    await events.emit('deal.updated', { dealId: updatedDeal.id, organizationId });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('[TRANSFER_CHANNEL_ERROR]', error);
    return NextResponse.json({ error: 'Внутренняя ошибка сервера' }, { status: 500 });
  }
}