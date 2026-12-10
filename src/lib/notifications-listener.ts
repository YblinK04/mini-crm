import { events } from './events';
import { prisma } from '@/lib/prisma';
import type { Message } from '@prisma/client';

interface MessageReceivedPayload {
  message: Message;
  contact: {
    id: string;
    firstName: string | null;
    lastName: string | null;
  };
  dealId: string | null;
  organizationId: string;
}

events.on<MessageReceivedPayload>('message.received', async (payload) => {
  const { message, contact, dealId, organizationId } = payload;

  if (message.direction !== 'IN') return;

  try {
    const admins = await prisma.user.findMany({
      where: {
        organizationId,
        role: { in: ['OWNER', 'ADMIN'] },
        isActive: true,
      },
      select: { id: true, email: true },
    });

    if (admins.length === 0) {
      console.warn('[NOTIFICATION] Админы не найдены для организации:', organizationId);
      return;
    }

    const contactName =
      [contact.firstName, contact.lastName].filter(Boolean).join(' ') || 'Клиент';
    const preview =
      message.content.length > 50
        ? `${message.content.slice(0, 50)}...`
        : message.content;

    let channelName = message.channel;
    if (dealId) {
      const deal = await prisma.deal.findUnique({
        where: { id: dealId },
        select: { source: true },
      });

      if (deal?.source) {
        channelName = deal.source;
      } else {
        const channelLabel: Record<string, string> = {
          TELEGRAM: 'Telegram',
          WEB: 'Веб-чат',
          WHATSAPP: 'WhatsApp',
          EMAIL: 'Email',
          PHONE: 'Телефон',
        };
        channelName = channelLabel[message.channel] || message.channel;
      }
    }

    await prisma.notification.createMany({
      data: admins.map((u) => ({
        userId: u.id,
        title: `Новое сообщение от ${contactName} (${channelName})`,
        message: preview,
        link: dealId ? `/inbox?openDeal=${dealId}` : '/inbox', 
      })),
    });

    console.log(
      `🔔 [NOTIFICATION] Создано ${admins.length} уведомлений: ${contactName} (${channelName})`,
    );
  } catch (e) {
    console.error('[NOTIFICATION_CREATE_ERROR]', e);
  }
});

console.log('[NOTIFICATION_LISTENER] Слушатель message.received зарегистрирован');