import { NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { taskService } from '@/services/task.service';
import { NotFoundError } from '@/lib/errors';
import { logDealActivity } from '@/services/activity.service';

const IdSchema = z.string().cuid();

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const session = await auth();
  if (!session?.user?.id || !session.user.organizationId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const idParsed = IdSchema.safeParse(id);
  if (!idParsed.success) {
    return NextResponse.json({ error: 'Invalid task id' }, { status: 400 });
  }

  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const { organizationId } = session.user;

  try {
    const existingTask = await prisma.task.findFirst({
      where: { id: idParsed.data, organizationId },
      select: {
        id: true,
        title: true,
        dealId: true,
        completedAt: true,
      },
    });

    if (!existingTask) {
      return NextResponse.json({ error: 'Задача не найдена' }, { status: 404 });
    }

    const updatedTask = await taskService.update(idParsed.data, organizationId, body);

    if (
      updatedTask.dealId &&
      body.completedAt &&
      !existingTask.completedAt
    ) {
      await logDealActivity({
        dealId: updatedTask.dealId,
        userId: session.user.id,
        type: 'TASK_COMPLETED',
        content: `Задача выполнена: «${updatedTask.title}»`,
        metadata: {
          taskId: updatedTask.id,
          taskTitle: updatedTask.title,
        },
      });
    }

    return NextResponse.json(updatedTask);
  } catch (error) {
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error('[tasks PATCH]', { id, organizationId, error });
    return NextResponse.json(
      { error: 'Не удалось обновить задачу' },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  const session = await auth();
  if (!session?.user?.id || !session.user.organizationId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await params;
  const idParsed = IdSchema.safeParse(id);
  if (!idParsed.success) {
    return NextResponse.json({ error: 'Invalid task id' }, { status: 400 });
  }

  const { organizationId } = session.user;

  try {
    
    const taskToDelete = await prisma.task.findFirst({
      where: { id: idParsed.data, organizationId },
      select: {
        id: true,
        title: true,
        dealId: true,
      },
    });

    if (!taskToDelete) {
      return NextResponse.json({ error: 'Задача не найдена' }, { status: 404 });
    }

    await taskService.delete(idParsed.data, organizationId);

   
    if (taskToDelete.dealId) {
      await logDealActivity({
        dealId: taskToDelete.dealId,
        userId: session.user.id,
        type: 'TASK_DELETED',
        content: `Задача удалена: «${taskToDelete.title}»`,
        metadata: {
          taskId: taskToDelete.id,
          taskTitle: taskToDelete.title,
        },
      });
    }
    

    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof NotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error('[tasks DELETE]', { id, organizationId, error });
    return NextResponse.json(
      { error: 'Не удалось удалить задачу' },
      { status: 500 },
    );
  }
}