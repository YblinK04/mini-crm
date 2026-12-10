import { NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

const EditSchema = z.object({
  content: z.string().trim().min(1, 'Сообщение не может быть пустым').max(4000),
});


export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.organizationId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const body = await request.json().catch(() => null);
  const parsed = EditSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Некорректный текст', details: parsed.error.flatten() }, 
      { status: 422 }
    );
  }

  try {
    const message = await prisma.message.findFirst({
      where: { id, organizationId: session.user.organizationId },
    });

    if (!message) {
      return NextResponse.json({ error: 'Сообщение не найдено' }, { status: 404 });
    }
    
    if (message.direction !== 'OUT') {
      return NextResponse.json(
        { error: 'Можно редактировать только свои сообщения' }, 
        { status: 403 }
      );
    }
    
    if (message.deletedAt) {
      return NextResponse.json({ error: 'Сообщение удалено' }, { status: 400 });
    }

    const updated = await prisma.message.update({
      where: { id },
      data: { 
        content: parsed.data.content,
        editedAt: new Date(),
      },
      select: { 
        id: true, 
        content: true, 
        editedAt: true,
        direction: true,
        deletedAt: true,
      }
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error('[MESSAGE_PATCH_ERROR]', error);
    return NextResponse.json({ error: 'Внутренняя ошибка сервера' }, { status: 500 });
  }
}


export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth();
  if (!session?.user?.organizationId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;

  try {
    const message = await prisma.message.findFirst({
      where: { id, organizationId: session.user.organizationId },
      select: { id: true, deletedAt: true } 
    });

    if (!message) {
      return NextResponse.json({ error: 'Сообщение не найдено' }, { status: 404 });
    }

    if (message.deletedAt) {
      return NextResponse.json({ success: true });
    }

    await prisma.message.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[MESSAGE_DELETE_ERROR]', error);
    return NextResponse.json({ error: 'Внутренняя ошибка сервера' }, { status: 500 });
  }
}