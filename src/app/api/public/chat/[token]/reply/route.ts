import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { Prisma } from '@prisma/client';
import { rateLimiter } from '@/lib/rate-limiter';
import { events } from '@/lib/events';

const AttachmentSchema = z.object({
  url: z.string().url(),
  name: z.string().max(255),
  type: z.enum(['image', 'document']),
  size: z.number().int().positive(),
});

const ReplySchema = z.object({
  text: z.string().trim().min(1, 'Сообщение не может быть пустым').max(4000),
  attachments: AttachmentSchema.nullable().optional(),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> },
): Promise<Response> {
  const session = await auth();
  if (!session?.user?.id || !session.user.organizationId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const rateStatus = rateLimiter.check(`reply:${session.user.id}`, 60, 60_000);
  if (rateStatus.limited) {
    return NextResponse.json(
      { error: 'Слишком много сообщений. Подождите минуту.' },
      {
        status: 429,
        headers: { 'Retry-After': String(rateStatus.retryAfterSec) },
      },
    );
  }

  const { token } = await params;
  const body = await request.json().catch(() => null);

  const parsed = ReplySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Некорректное сообщение', details: parsed.error.flatten() },
      { status: 422 },
    );
  }

  try {
    const deal = await prisma.deal.findUnique({
      where: { publicToken: token },
      select: {
        id: true,
        organizationId: true,
        chatClosedAt: true,
        contacts: {
          take: 1,
          select: { id: true, blockedAt: true },
        },
      },
    });

    if (!deal) {
      return NextResponse.json({ error: 'Чат не найден' }, { status: 404 });
    }

    if (deal.organizationId !== session.user.organizationId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (deal.chatClosedAt) {
      return NextResponse.json(
        { error: 'Чат закрыт. Невозможно отправить сообщение.' },
        { status: 410 }
      );
    }

    if (deal.contacts[0]?.blockedAt) {
      return NextResponse.json(
        { error: 'Контакт заблокирован. Невозможно отправить сообщение.' },
        { status: 403 }
      );
    }

    const contact = await prisma.contact.findFirst({
      where: {
        organizationId: deal.organizationId,
        telegramUsername: `web:${token}`,
      },
      select: { id: true },
    });

    if (!contact) {
      return NextResponse.json(
        { error: 'Контакт для веб-чата не найден' },
        { status: 404 }
      );
    }

    const message = await prisma.message.create({
      data: {
        organizationId: deal.organizationId,
        contactId: contact.id,
        dealId: deal.id,
        channel: 'WEB',
        direction: 'OUT',
        externalChatId: token,
        externalMessageId: randomUUID(),
        content: parsed.data.text,
        attachments: parsed.data.attachments ?? Prisma.JsonNull,
        rawPayload: { authorId: session.user.id },
      },
      select: {
        id: true,
        direction: true,
        channel: true,
        content: true,
        createdAt: true,
        contactId: true,
        attachments: true,
      },
    });

    await events
      .emit('message.sent', {
        message,
        organizationId: deal.organizationId,
        dealId: deal.id,
      })
      .catch((e) => console.error('[REPLY_EMIT_ERROR]', e));

    return NextResponse.json(message, {
      status: 201,
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate, private',
      },
    });
  } catch (error: unknown) {
    console.error('[PUBLIC_CHAT_REPLY]', { error });
    return NextResponse.json(
      { error: 'Внутренняя ошибка сервера' },
      { status: 500 },
    );
  }
}