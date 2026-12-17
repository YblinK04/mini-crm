import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { z } from "zod";
import { isPrismaNotFound } from "@/lib/errors";
import { logDealActivity } from '@/services/activity.service';

interface RouteContext {
  params: Promise<{
    id: string;
  }>;
}

const patchDealSchema = z.object({
  stageId: z.string().cuid().optional(),
  order: z.number().int().optional(),

  title: z.string().min(1).max(255).optional(),
  description: z.string().nullable().optional(),
  budget: z.number().min(0).optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
  customFields: z.record(z.string(), z.string()).optional(),
  channel: z.enum(['TELEGRAM', 'WHATSAPP', 'PHONE', 'MEETING', 'CRM_CHAT']).optional().nullable(),
  contactIds: z.array(z.string().cuid()).optional(),
});

export const GET = auth(async (req, ctx) => {
  const organizationId = req.auth?.user?.organizationId;

  if (!organizationId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id: dealId } = await (ctx as unknown as RouteContext).params;

    const deal = await prisma.deal.findFirst({
      where: { id: dealId, organizationId },
      include: {
        company: true,
        contacts: true,
        documents: { orderBy: { createdAt: 'desc' } },
        activities: {
          orderBy: { createdAt: 'desc' },
          include: {
            user: { select: { name: true, image: true } }
          }
        },
        assignee: {
          select: { id: true, name: true, image: true }
        }
      }
    });

    if (!deal) {
      return NextResponse.json({ error: "Сделка не найдена или доступ ограничен" }, { status: 404 });
    }

    return NextResponse.json(deal);
  } catch (error: unknown) {
    console.error(`[CRM_API_DEAL_GET_FAILED]`, error);
    return NextResponse.json({ error: "Не удалось загрузить данные сделки" }, { status: 500 });
  }
});

export const PATCH = auth(async (req, ctx) => {
  const userId = req.auth?.user?.id;
  const organizationId = req.auth?.user?.organizationId;

  if (!userId || !organizationId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id: dealId } = await (ctx as unknown as RouteContext).params;

    const jsonBody = await req.json().catch(() => null);
    if (!jsonBody) {
      return NextResponse.json({ error: "Некорректный JSON" }, { status: 400 });
    }

    const parsedBody = patchDealSchema.safeParse(jsonBody);
    if (!parsedBody.success) {
      return NextResponse.json({
        error: "Некорректный формат переданных данных",
        details: parsedBody.error.flatten(),
      }, { status: 400 });
    }

    const data = parsedBody.data;

    const existingDeal = await prisma.deal.findFirst({
      where: { id: dealId, organizationId },
      select: {
        id: true,
        stageId: true,
        title: true,
        budget: true,
        priority: true,
        description: true,
        channel: true,
      },
    });

    if (!existingDeal) {
      return NextResponse.json(
        { error: "Сделка не найдена в вашей организации" },
        { status: 404 },
      );
    }

    let resolvedPipelineId: string | undefined;
    if (data.stageId !== undefined) {
      const stage = await prisma.stage.findUnique({
        where: { id: data.stageId },
        select: {
          id: true,
          pipelineId: true,
          pipeline: { select: { organizationId: true } },
        },
      });

      if (!stage) {
        return NextResponse.json({ error: "Этап не найден" }, { status: 400 });
      }

      if (stage.pipeline.organizationId !== organizationId) {
        return NextResponse.json(
          { error: "Этот этап принадлежит другой организации" },
          { status: 403 },
        );
      }

      resolvedPipelineId = stage.pipelineId;
    }

    if (data.contactIds && data.contactIds.length > 0) {
      const uniqueContactIds = Array.from(new Set(data.contactIds));
      const owned = await prisma.contact.findMany({
        where: {
          id: { in: uniqueContactIds },
          organizationId,
        },
        select: { id: true },
      });
      if (owned.length !== uniqueContactIds.length) {
        return NextResponse.json(
          { error: "Некоторые контакты не найдены в вашей организации" },
          { status: 400 },
        );
      }
    }

    const stageIsChanging = data.stageId !== undefined && data.stageId !== existingDeal.stageId;
  
    const updateData = {
      ...(data.stageId !== undefined && { stageId: data.stageId }),
      ...(resolvedPipelineId !== undefined && { pipelineId: resolvedPipelineId }),
      ...(data.order !== undefined && { order: data.order }),
      ...(data.title !== undefined && { title: data.title }),
      ...(data.description !== undefined && { description: data.description }),
      ...(data.budget !== undefined && { budget: data.budget }),
      ...(data.priority !== undefined && { priority: data.priority }),
      ...(data.customFields !== undefined && { customFields: data.customFields }),
      ...(data.channel !== undefined && { channel: data.channel }),
      ...(stageIsChanging && { stageEnteredAt: new Date() }), 
    };

    if (Object.keys(updateData).length === 0 && data.contactIds === undefined) {
      return NextResponse.json(
        { error: "Отсутствуют поля для обновления" },
        { status: 400 },
      );
    }

    const updatedDeal = await prisma.deal.update({
      where: { id: dealId, organizationId },
      data: {
        ...updateData,
        ...(data.contactIds !== undefined && {
          contacts: {
            set: data.contactIds.map((cId) => ({ id: cId })),
          },
        }),
      },
      include: {
        contacts: {
          select: { id: true, firstName: true, lastName: true },
        },
      },
    });

    
    const logs: Promise<void>[] = [];

    if (data.title !== undefined && data.title !== existingDeal.title) {
      logs.push(logDealActivity({
        dealId, userId, type: 'TITLE_CHANGED',
        content: `Название: «${existingDeal.title}» → «${data.title}»`,
        metadata: { field: 'title', from: existingDeal.title, to: data.title },
      }));
    }

    if (data.budget !== undefined && data.budget !== existingDeal.budget) {
      logs.push(logDealActivity({
        dealId, userId, type: 'BUDGET_CHANGED',
        content: `Бюджет: ${(existingDeal.budget / 100).toLocaleString('ru-RU')} ₽ → ${(data.budget / 100).toLocaleString('ru-RU')} ₽`,
        metadata: { field: 'budget', from: existingDeal.budget, to: data.budget },
      }));
    }

    if (data.priority !== undefined && data.priority !== existingDeal.priority) {
      logs.push(logDealActivity({
        dealId, userId, type: 'PRIORITY_CHANGED',
        content: `Приоритет: ${existingDeal.priority} → ${data.priority}`,
        metadata: { field: 'priority', from: existingDeal.priority, to: data.priority },
      }));
    }

    if (data.description !== undefined && data.description !== existingDeal.description) {
      logs.push(logDealActivity({
        dealId, userId, type: 'DESCRIPTION_CHANGED',
        content: existingDeal.description ? 'Описание сделки обновлено' : 'Добавлено описание сделки',
        metadata: { field: 'description' },
      }));
    }

    if (data.channel !== undefined && data.channel !== existingDeal.channel) {
      logs.push(logDealActivity({
        dealId, userId, type: 'CHANNEL_CHANGED',
        content: `Канал: ${existingDeal.channel ?? 'не указан'} → ${data.channel ?? 'не указан'}`,
        metadata: { field: 'channel', from: existingDeal.channel, to: data.channel },
      }));
    }

    if (logs.length > 0) {
      await Promise.all(logs);
    }

    const stageChanged = data.stageId !== undefined && data.stageId !== existingDeal.stageId;

    if (stageChanged) {
      try {
        const { events } = await import('@/lib/events');
        await events.emit('deal.stageChanged', {
          deal: {
            id: updatedDeal.id,
            title: updatedDeal.title,
            stageId: updatedDeal.stageId,
            organizationId: updatedDeal.organizationId,
          },
          oldStageId: existingDeal.stageId,
          newStageId: data.stageId,
          organizationId,
          userId,
        });
        console.log(`📢 [EVENT] deal.stageChanged: ${existingDeal.stageId} → ${data.stageId}`);
      } catch (emitError) {
        console.error('[EVENT_EMIT_ERROR]', emitError);
      }
    }

    return NextResponse.json({ success: true, data: updatedDeal });

  } catch (error: unknown) {
    console.error(`[CRM_API_DEAL_PATCH_FAILED]`, error);

    if (isPrismaNotFound(error)) {
      return NextResponse.json(
        { error: "Сделка не найдена в вашей организации" },
        { status: 404 },
      );
    }

    return NextResponse.json(
      { error: "Не удалось обновить данные сделки" },
      { status: 500 },
    );
  }
});

export const DELETE = auth(async (req, ctx) => {
  const userId = req.auth?.user?.id;
  const organizationId = req.auth?.user?.organizationId;
  if (!userId || !organizationId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { id: dealId } = await (ctx as unknown as RouteContext).params;
    if (!dealId) {
      return NextResponse.json(
        { error: 'Идентификатор сделки не указан' },
        { status: 400 },
      );
    }

    const url = new URL(req.url);
    const shouldBlock = url.searchParams.get('block') === 'true';

    const existingDeal = await prisma.deal.findFirst({
      where: { id: dealId, organizationId },
      select: {
        id: true,
        title: true,
        stageId: true,        
        pipelineId: true,     
        budget: true,         
        contacts: { select: { id: true } },
      },
    });

    if (!existingDeal) {
      return NextResponse.json(
        { error: 'Сделка не найдена или доступ ограничен' },
        { status: 404 },
      );
    }

    await prisma.$transaction(async (tx) => {
      if (shouldBlock && existingDeal.contacts.length > 0) {
        await tx.contact.updateMany({
          where: {
            id: { in: existingDeal.contacts.map((c) => c.id) },
          },
          data: { blockedAt: new Date() },
        });
      }

      await tx.deal.delete({
        where: { id: dealId, organizationId },
      });
    });

    try {
      await prisma.auditLog.create({
        data: {
          organizationId,
          pipelineId: existingDeal.pipelineId,  
          userId,
          action: 'DEAL_DELETED',
          metadata: {
            dealId: existingDeal.id,
            dealTitle: existingDeal.title,
            stageId: existingDeal.stageId,
            budget: existingDeal.budget,
            blocked: shouldBlock,
            blockedContactIds: shouldBlock
              ? existingDeal.contacts.map((c) => c.id)
              : [],
          },
        },
      });
    } catch (auditError) {
      console.error('[CRM_API_DEAL_DELETE_AUDIT_FAILED]', auditError);
    }

    try {
      const admins = await prisma.user.findMany({
        where: {
          organizationId,
          role: { in: ['OWNER', 'ADMIN'] },
          isActive: true,
        },
        select: { id: true },
      });

      if (admins.length > 0) {
        await prisma.notification.createMany({
          data: admins.map((u) => ({
            userId: u.id,
            title: 'Сделка удалена 🗑️',
            message: `Сделка "${existingDeal.title}" удалена.${
              shouldBlock ? ' Контакт(ы) заблокированы.' : ''
            }`,
          })),
        });
      }
    } catch (notifyError) {
      console.error('[CRM_API_DEAL_DELETE_NOTIFY_FAILED]', notifyError);
    }

    return NextResponse.json({ 
      success: true,
      pipelineId: existingDeal.pipelineId,
    });
  } catch (error: unknown) {
    console.error(`[CRM_API_DEAL_DELETE_CRITICAL_FAILED]`, error);
    if (isPrismaNotFound(error)) {
      return NextResponse.json(
        { error: 'Сделка не найдена или доступ ограничен' },
        { status: 404 },
      );
    }
    return NextResponse.json(
      { error: 'Не удалось удалить сделку из-за ограничений СУБД' },
      { status: 500 },
    );
  }
});