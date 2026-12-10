import { NextResponse } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { PublicMessageService } from '@/services/public-message.service';

const EditSchema = z.object({
  content: z.string().trim().min(1, 'Сообщение не может быть пустым').max(4000),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ token: string; id: string }> },
) {
  const { token, id } = await params;
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';

  try {
    await PublicMessageService.validateAction({
      token,
      messageId: id,
      requiredDirection: 'IN',
      ip,
      rateLimitKey: `public-msg-edit:${ip}:${token}`,
    });

    const body = await request.json().catch(() => null);
    const parsed = EditSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Некорректный текст' }, { status: 422 });
    }

    const updated = await prisma.message.update({
      where: { id },
      data: { content: parsed.data.content, editedAt: new Date() },
      select: { id: true, content: true, editedAt: true, direction: true, deletedAt: true },
    });

    return NextResponse.json(updated);
  } catch (error: unknown) {
    return handlePublicMessageError(error);
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ token: string; id: string }> },
) {
  const { token, id } = await params;
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';

  try {
    const message = await PublicMessageService.validateAction({
      token,
      messageId: id,
      requiredDirection: 'IN',
      ip,
      rateLimitKey: `public-msg-del:${ip}:${token}`,
    });

    if (message.deletedAt) {
      return NextResponse.json({ success: true });
    }

    await prisma.message.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    return handlePublicMessageError(error);
  }
}

function handlePublicMessageError(error: unknown) {
  const msg = error instanceof Error ? error.message : String(error);
  
  switch (msg) {
    case 'RATE_LIMITED':
      return NextResponse.json({ error: 'Слишком много запросов' }, { status: 429 });
    case 'NOT_FOUND':
      return NextResponse.json({ error: 'Сообщение или чат не найдены' }, { status: 404 });
    case 'CHAT_CLOSED':
    case 'TOKEN_EXPIRED':
      return NextResponse.json({ error: 'Чат закрыт или срок действия истёк' }, { status: 410 });
    case 'CONTACT_BLOCKED':
      return NextResponse.json({ error: 'Доступ заблокирован' }, { status: 403 });
    case 'FORBIDDEN_DIRECTION':
      return NextResponse.json({ error: 'Нельзя изменять чужие сообщения' }, { status: 403 });
    case 'ALREADY_DELETED':
      return NextResponse.json({ error: 'Сообщение уже удалено' }, { status: 400 });
    default:
      console.error('[PUBLIC_MESSAGE_API_ERROR]', error);
      return NextResponse.json({ error: 'Внутренняя ошибка сервера' }, { status: 500 });
  }
}