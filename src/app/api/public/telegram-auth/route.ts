import { NextResponse } from 'next/server';
import { z } from 'zod';
import { randomBytes, createHmac, createHash } from 'crypto';
import { prisma } from '@/lib/prisma';
import { getSettings } from '@/lib/settings';
import { getOrCreateInboxPipeline } from '@/lib/inbox-pipeline';
import { rateLimiter } from '@/lib/rate-limiter';

const AuthSchema = z.object({
  initData: z.string(),
  userData: z.object({
    telegramId: z.string(),
    firstName: z.string().optional(),
    lastName: z.string().optional(),
    username: z.string().optional(),
  }),
});

function validateTelegramInitData(initData: string, botToken: string): boolean {
  try {
    const params = new URLSearchParams(initData);
    const hash = params.get('hash');
    
    if (!hash) {
      console.error('[TELEGRAM_AUTH] Missing hash in initData');
      return false;
    }

    const dataCheckArr: string[] = [];
    params.forEach((value, key) => {
      if (key !== 'hash') {
        dataCheckArr.push(`${key}=${value}`);
      }
    });
    
    const dataCheckString = dataCheckArr.sort().join('\n');

    const secretKey = createHmac('sha256', 'WebAppData')
      .update(botToken)
      .digest();

    const computedHash = createHmac('sha256', secretKey)
      .update(dataCheckString)
      .digest('hex');

    if (computedHash !== hash) {
      console.error('[TELEGRAM_AUTH] Hash mismatch - possible forgery attempt');
      return false;
    }

    const authDate = params.get('auth_date');
    if (authDate) {
      const authTimestamp = parseInt(authDate, 10);
      const now = Math.floor(Date.now() / 1000);
      const MAX_AGE = 24 * 60 * 60;
      
      if (now - authTimestamp > MAX_AGE) {
        console.error('[TELEGRAM_AUTH] initData expired (older than 24 hours)');
        return false;
      }
    }

    return true;
  } catch (error) {
    console.error('[TELEGRAM_AUTH] Validation error:', error);
    return false;
  }
}

export async function POST(req: Request) {
  const ip =
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    req.headers.get('x-real-ip') ??
    'unknown';

  const rateStatus = rateLimiter.check(`telegram-auth:${ip}`, 10, 60_000);
  if (rateStatus.limited) {
    return NextResponse.json(
      { error: 'Слишком много попыток. Попробуйте позже.' },
      { 
        status: 429,
        headers: { 'Retry-After': String(rateStatus.retryAfterSec) }
      },
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = AuthSchema.safeParse(body);
  
  if (!parsed.success) {
    console.error('[TELEGRAM_AUTH] Invalid request body:', parsed.error.flatten());
    return NextResponse.json({ error: 'Некорректные данные' }, { status: 400 });
  }

  const { initData, userData } = parsed.data;
  
  const settings = await getSettings();
  if (!settings) {
    console.error('[TELEGRAM_AUTH] Settings not found');
    return NextResponse.json({ error: 'Настройки не найдены' }, { status: 404 });
  }

  if (!settings.telegramBotToken) {
    console.error('[TELEGRAM_AUTH] Telegram bot not configured');
    return NextResponse.json(
      { error: 'Telegram-бот не настроен. Обратитесь к администратору.' },
      { status: 503 }
    );
  }

  if (!validateTelegramInitData(initData, settings.telegramBotToken)) {
    console.error('[TELEGRAM_AUTH] Invalid initData signature - possible attack attempt', {
      telegramIdHash: createHash('sha256').update(userData.telegramId).digest('hex').slice(0, 8),
      username: userData.username ? '***' : undefined,
      ip,
    });
    return NextResponse.json(
      { error: 'Неверная подпись данных. Откройте приложение через Telegram-бота.' },
      { status: 401 }
    );
  }

  try {
    const { telegramId, firstName, lastName, username } = userData;

    const contact = await prisma.contact.upsert({
      where: {
        organizationId_telegramChatId: {
          organizationId: settings.organizationId,
          telegramChatId: telegramId,
        },
      },
      update: {
        firstName: firstName || undefined,
        lastName: lastName || undefined,
        telegramUsername: username || undefined,
      },
      create: {
        organizationId: settings.organizationId,
        telegramChatId: telegramId,
        firstName: firstName || 'Клиент из Telegram',
        lastName: lastName || null,
        telegramUsername: username || null,
      },
    });

    console.log('[TELEGRAM_AUTH] Contact upserted:', {
      contactId: contact.id,
      telegramIdHash: createHash('sha256').update(telegramId).digest('hex').slice(0, 8),
      organizationId: settings.organizationId,
    });

    let deal = await prisma.deal.findFirst({
      where: {
        organizationId: settings.organizationId,
        contacts: { some: { id: contact.id } },
        archivedAt: null,
      },
      select: { id: true, publicToken: true, publicTokenExpiresAt: true },
    });

    if (!deal) {
      const inbox = await getOrCreateInboxPipeline(settings.organizationId);
      const firstStage = inbox.stages[0];
      
      if (!firstStage) {
        console.error('[TELEGRAM_AUTH] No stages in inbox pipeline');
        throw new Error('Нет этапов в Воронке входящих сообщений');
      }

      deal = await prisma.deal.create({
        data: {
          organizationId: settings.organizationId,
          pipelineId: inbox.id,
          stageId: firstStage.id,
          title: `Заявка из Mini App: ${firstName || 'Клиент'}`,
          contacts: { connect: { id: contact.id } },
          channel: 'WEB',
          source: 'Mini App',
        },
        select: { id: true, publicToken: true, publicTokenExpiresAt: true },
      });

      console.log('[TELEGRAM_AUTH] New deal created:', {
        dealId: deal.id,
        contactId: contact.id,
      });
    }

    let token = deal.publicToken;
    const tokenExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    if (!token || (deal.publicTokenExpiresAt && deal.publicTokenExpiresAt < new Date())) {
      token = randomBytes(32).toString('base64url');
      
      await prisma.deal.update({
        where: { id: deal.id },
        data: {
          publicToken: token,
          publicTokenExpiresAt: tokenExpiresAt,
        },
      });

      console.log('[TELEGRAM_AUTH] Token generated/refreshed for deal:', deal.id);
    }

    return NextResponse.json({
      token,
      expiresAt: tokenExpiresAt.toISOString(),
    });
  } catch (error) {
    console.error('[TELEGRAM_AUTH_ERROR]', {
      error: error instanceof Error ? error.message : String(error),
      telegramIdHash: createHash('sha256').update(userData.telegramId).digest('hex').slice(0, 8),
      organizationId: settings.organizationId,
      ip,
    });
    
    return NextResponse.json(
      { error: 'Ошибка авторизации. Попробуйте еще раз.' },
      { status: 500 }
    );
  }
}