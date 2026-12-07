import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';

export type PipelineAuditAction =
  | 'PIPELINE_CREATED'
  | 'PIPELINE_DELETED'
  | 'STAGE_CREATED'
  | 'STAGE_UPDATED'
  | 'STAGE_DELETED'
  | 'DEAL_HISTORY_DELETED'   
  | 'DEAL_HISTORY_ARCHIVED'

interface LogParams {
  organizationId: string;
  pipelineId?: string | null; 
  userId: string | null;
  action: PipelineAuditAction;
  metadata?: Prisma.InputJsonValue;
}


export async function logPipelineAudit(params: LogParams): Promise<void> {
  if (!params.organizationId) {
    console.error('[PIPELINE_AUDIT_VALIDATION] organizationId is required');
    return;
  }

  if (!params.action) {
    console.error('[PIPELINE_AUDIT_VALIDATION] action is required');
    return;
  }

  try {
    await prisma.auditLog.create({
      data: {
        organizationId: params.organizationId,
        pipelineId: params.pipelineId || null,
        userId: params.userId,
        action: params.action,
        ...(params.metadata !== undefined && { metadata: params.metadata }),
      },
    });
  } catch (error) {
    console.error('[PIPELINE_AUDIT_FAILED]', {
      action: params.action,
      pipelineId: params.pipelineId,
      userId: params.userId,
      organizationId: params.organizationId,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}