import { NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { requireOwnerOrAdmin } from '@/lib/auth-helpers';
import * as tg from '@/lib/channels/telegram/client';
import { getSettings } from '@/lib/settings';

const SetupSchema = z.object({
  token: z.string().trim().min(1, 'Токен не может быть пустым'),
});

export async function POST(request: Request): Promise<Response> {
  const session = await auth();
  const denied = requireOwnerOrAdmin(session);
  if (denied) return denied;

  const organizationId = session!.user.organizationId;

  const body = await request.json().catch(() => null);
  const parsed = SetupSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Некорректный токен', details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { token } = parsed.data;
  const publicUrl = process.env.PUBLIC_URL;

  if (!publicUrl) {
    return NextResponse.json(
      { error: 'Переменная окружения PUBLIC_URL не задана. Мини-приложение не может быть настроено.' },
      { status: 500 },
    );
  }

  const miniAppUrl = `${publicUrl.replace(/\/+$/, '')}/mini-app`;

  try {
    console.log('[SETUP_MINI_APP] Шаг 1: Проверка токена через getMe...');
    const me = await tg.getMe(token);
    console.log('[SETUP_MINI_APP] Бот найден:', me.username);

    console.log('[SETUP_MINI_APP] Шаг 2: Настройка бота (меню, команды, описание)...');
    await Promise.all([
      tg.setChatMenuButton(token, {
        type: 'web_app',
        text: 'Открыть приложение',
        web_app: { url: miniAppUrl },
      }),
      tg.setMyCommands(token, [
        { command: 'start', description: 'Начать работу' },
        { command: 'help', description: 'Помощь и поддержка' },
      ]),
      tg.setMyDescription(token, 'Официальный чат поддержки. Нажмите кнопку ниже, чтобы написать нам.'),
      tg.deleteWebhook(token, { drop_pending_updates: true }),
    ]);
    console.log('[SETUP_MINI_APP] Бот успешно настроен в Telegram');

    let settings = await getSettings();
    
    if (!settings) {
      console.warn('[SETUP_MINI_APP] Запись в settings не найдена. Создаём автоматически...');
      
      if (!organizationId) {
        return NextResponse.json(
          { error: 'Не удалось определить организацию пользователя' },
          { status: 400 },
        );
      }

      settings = await prisma.settings.create({
        data: {
          organizationId,
          telegramBotToken: token,
          telegramBotUsername: me.username || null,
          telegramWebhookSecret: null,
        },
      });
      console.log('[SETUP_MINI_APP] Запись в settings создана для организации:', organizationId);
    } else {
      console.log('[SETUP_MINI_APP] Шаг 3: Обновление существующих настроек...');
      await prisma.settings.update({
        where: { organizationId: settings.organizationId },
        data: {
          telegramBotToken: token,
          telegramBotUsername: me.username || null,
          telegramWebhookSecret: null,
        },
      });
    }

    return NextResponse.json({
      success: true,
      bot: {
        username: me.username,
        name: me.first_name,
        miniAppUrl,
      },
    });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorStack = error instanceof Error ? error.stack : undefined;
    
    console.error('[SETUP_MINI_APP_ERROR]', {
      message: errorMessage,
      stack: errorStack,
      error,
    });

    const isInvalidToken =
      errorMessage.includes('Unauthorized') ||
      errorMessage.includes('401') ||
      errorMessage.toLowerCase().includes('not found');

    const isNetworkError =
      errorMessage.includes('ECONNREFUSED') ||
      errorMessage.includes('ENOTFOUND') ||
      errorMessage.includes('timeout');

    let userMessage = 'Не удалось настроить бота.';
    if (isInvalidToken) {
      userMessage = 'Неверный токен бота. Проверьте его в @BotFather.';
    } else if (isNetworkError) {
      userMessage = 'Не удалось связаться с Telegram API. Проверьте прокси-сервер.';
    } else if (errorMessage.includes('PUBLIC_URL')) {
      userMessage = 'Переменная PUBLIC_URL не настроена на сервере.';
    } else if (errorMessage.includes('Настройки')) {
      userMessage = 'Ошибка работы с настройками организации. Обратитесь к администратору.';
    }

    return NextResponse.json(
      { error: userMessage, details: errorMessage },
      { status: 400 },
    );
  }
}