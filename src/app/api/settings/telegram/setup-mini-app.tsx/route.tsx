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

  const body = await request.json().catch(() => null);
  const parsed = SetupSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Некорректный токен', details: parsed.error.flatten() }, 
      { status: 400 }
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
    const me = await tg.getMe(token);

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

    const settings = await getSettings();
    if (!settings) throw new Error('Настройки организации не найдены');

    await prisma.settings.update({
      where: { organizationId: settings.organizationId },
      data: {
        telegramBotToken: token,
        telegramBotUsername: me.username || null,
        telegramWebhookSecret: null, 
      },
    });

    return NextResponse.json({
      success: true,
      bot: { 
        username: me.username, 
        name: me.first_name,
        miniAppUrl 
      },
    });
  } catch (error: any) {
    console.error('[SETUP_MINI_APP_ERROR]', error);
    
    const isInvalidToken = error?.description?.includes('Unauthorized') || error?.message?.includes('401');
    
    return NextResponse.json(
      { 
        error: isInvalidToken 
          ? 'Неверный токен бота. Проверьте его в @BotFather.' 
          : 'Не удалось настроить бота. Проверьте консоль сервера для деталей.' 
      },
      { status: 400 },
    );
  }
}