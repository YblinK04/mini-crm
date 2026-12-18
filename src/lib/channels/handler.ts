import { randomBytes } from 'crypto';
import { prisma } from '@/lib/prisma';
import { getSettings } from '@/lib/settings';
import { contactService } from '@/services/contact.service';
import { messageService } from '@/services/message.service';
import { events } from '@/lib/events';
import { rateLimiter } from '@/lib/rate-limiter';
import { getAdapter } from './registry';
import { getOrCreateInboxPipeline } from '@/lib/inbox-pipeline';
import type { IncomingMessage } from './types';

export function invalidateClassifier(_organizationId: string): void {
  // classifierCache.delete(_organizationId);
}

export async function handleIncomingMessage(msg: IncomingMessage): Promise<void> {
  const settings = await getSettings();
  if (!settings) {
    console.warn('[handler] Settings not configured, skipping message');
    return;
  }

  const { organizationId } = settings;

  if (msg.callbackQueryId) {
    if (settings.telegramBotToken && msg.channel === 'TELEGRAM') {
      try {
        const tg = await import('./telegram/client');
        if (tg.answerCallbackQuery) {
          await tg.answerCallbackQuery(
            settings.telegramBotToken,
            msg.callbackQueryId,
          );
        }
      } catch (e) {
        console.error('[handler] answerCallbackQuery failed:', e);
      }
    }
    console.log(`[callback] ${msg.callbackData} от ${msg.externalChatId}`);
    return;
  }

  const rateLimitKey = `${msg.channel}:${msg.externalChatId}`;
  const rateStatus = rateLimiter.check(rateLimitKey, 15, 60_000);
  if (rateStatus.limited) {
    console.warn(
      `[rate-limit] Флуд от ${rateLimitKey}, retry after ${rateStatus.retryAfterSec}s`,
    );
    return;
  }

  if (msg.channel === 'TELEGRAM') {
    const existingContact = await prisma.contact.findFirst({
      where: {
        organizationId,
        telegramChatId: msg.externalChatId,
      },
      select: { blockedAt: true },
    });

    if (existingContact?.blockedAt) {
      console.log(
        `🚫 [BLOCKED] Игнорируем сообщение от заблокированного ${msg.externalChatId}`,
      );
      return;
    }
  }

  const contact = await contactService.findOrCreateByExternalId({
    organizationId,
    channel: msg.channel,
    externalId: msg.externalChatId,
    displayName: msg.displayName,
    username: msg.username,
  });

  const dealId = await findOrCreateDealForContact(
    organizationId,
    contact.id,
    contact.firstName,
    msg.channel,
  );

  const { message, created } = await messageService.save({
    organizationId,
    contactId: contact.id,
    dealId,
    channel: msg.channel,
    direction: 'IN',
    externalChatId: msg.externalChatId,
    externalMessageId: msg.externalMessageId,
    content: msg.text,
    rawPayload: msg.rawPayload,
  });

  if (!created) return;


  if (dealId && settings.telegramBotToken && msg.channel === 'TELEGRAM') {
    void sendWelcomeButton({
      botToken: settings.telegramBotToken,
      chatId: msg.externalChatId,
      dealId,
    }).catch((e) => console.error('[handler] welcome button failed:', e));
  }

  await events.emit('message.received', {
    message,
    contact,
    dealId,
    organizationId,
  });
}

async function sendWelcomeButton(params: {
  botToken: string;
  chatId: string;
  dealId: string;
}): Promise<void> {
  const { botToken, chatId, dealId } = params;
  const publicUrl = process.env.PUBLIC_URL;

  if (!publicUrl) {
    console.warn('[handler] PUBLIC_URL не задан, кнопка не отправлена');
    return;
  }

  const deal = await prisma.deal.findUnique({
    where: { id: dealId },
    select: { publicToken: true },
  });

  if (deal?.publicToken) return;

  const publicToken = randomBytes(32).toString('base64url');

  const claimed = await prisma.deal.updateMany({
    where: { id: dealId, publicToken: null },
    data: { publicToken },
  });

  if (claimed.count === 0) return;

  const webUrl = `${publicUrl.replace(/\/+$/, '')}/chat/${publicToken}`;

  const adapter = getAdapter('TELEGRAM');
  await adapter.sendMessage(
    chatId,
    'Здравствуйте! Мы получили вашу заявку. Нажмите кнопку ниже, чтобы открыть чат с менеджером.',
    {
      replyMarkup: {
        inline_keyboard: [[{ text: '💬 Открыть чат', url: webUrl }]],
      },
    },
  );
}

const DEAL_LOCK = new Map<string, Promise<string | null>>();

async function findOrCreateDealForContactInner(
  organizationId: string,
  contactId: string,
  contactName: string,
  channel: string,
): Promise<string | null> {
  const existing = await prisma.deal.findFirst({
    where: {
      organizationId,
      contacts: { some: { id: contactId } },
    },
    orderBy: { updatedAt: 'desc' },
    select: { id: true },
  });

  if (existing) return existing.id;

  const inbox = await getOrCreateInboxPipeline(organizationId);
  const firstStage = inbox.stages[0];

  if (!firstStage) {
    console.warn(
      `[handler] Нет этапов в "Входящих" для организации ${organizationId}`,
    );
    return null;
  }

  const title =
    contactName && contactName !== 'Без имени'
      ? `Заявка: ${contactName}`
      : 'Новая заявка из чата';

  const sourceMap: Record<string, string> = {
    TELEGRAM: 'Telegram',
    WEB: 'Веб-чат',
    WHATSAPP: 'WhatsApp',
    EMAIL: 'Email',
    PHONE: 'Телефон',
    MEETING: 'Встреча',
    CRM_CHAT: 'Чат CRM',
  };

  const newDeal = await prisma.deal.create({
    data: {
      organizationId,
      pipelineId: inbox.id,
      stageId: firstStage.id,
      title,
      contacts: { connect: { id: contactId } },
      channel: channel,
      source: sourceMap[channel] || channel,
      budget: 0,
      priority: 'MEDIUM',
      originIsInbox: true,
    },
    select: { id: true },
  });

  console.log(
    `📥 [INBOX] Новая сделка ${newDeal.id} создана в "Входящих" с каналом ${channel} и source ${sourceMap[channel] || channel}`,
  );
  return newDeal.id;
}

async function findOrCreateDealForContact(
  organizationId: string,
  contactId: string,
  contactName: string,
  channel: string,
): Promise<string | null> {
  const lockKey = `${organizationId}:${contactId}`;
  const inflight = DEAL_LOCK.get(lockKey);
  if (inflight) return inflight;

  const promise = findOrCreateDealForContactInner(
    organizationId,
    contactId,
    contactName,
    channel,
  ).finally(() => {
    DEAL_LOCK.delete(lockKey);
  });

  DEAL_LOCK.set(lockKey, promise);
  return promise;
}