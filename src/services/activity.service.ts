import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export type DealActivityType =
  | 'NOTE'
  | 'DEAL_CREATED'
  | 'TITLE_CHANGED'
  | 'BUDGET_CHANGED'
  | 'PRIORITY_CHANGED'
  | 'DESCRIPTION_CHANGED'
  | 'STAGE_CHANGED'
  | 'CHANNEL_CHANGED'
  | 'TASK_CREATED'
  | 'TASK_COMPLETED'
  | 'TASK_DELETED'
  | 'DEAL_ARCHIVED';

interface LogParams {
  dealId: string;
  userId: string;
  type: DealActivityType;
  content: string;
  metadata?: Prisma.InputJsonValue;
}


export async function logDealActivity(
  params: LogParams,
  tx?: Prisma.TransactionClient,
): Promise<void> {
  const client = tx ?? prisma;
  
  try {
    await client.activityLog.create({
      data: {
        dealId: params.dealId,
        userId: params.userId,
        type: params.type,
        content: params.content,
        ...(params.metadata !== undefined && { metadata: params.metadata }),
      },
    });
  } catch (error) {
    console.error('[ACTIVITY_LOG_FAILED]', { 
      type: params.type, 
      dealId: params.dealId, 
      userId: params.userId,
      error: error instanceof Error ? error.message : String(error) 
    });
  }
}