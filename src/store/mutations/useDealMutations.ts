'use client';

import { useRouter } from 'next/navigation';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useDealStore, KanbanDeal } from '@/store/useDealStore';
import { toast } from 'sonner';

function generateClientUid(): string {
  const cryptoRef = typeof window !== 'undefined' ? window.crypto : null;
  if (cryptoRef && cryptoRef.randomUUID) {
    return `client-${cryptoRef.randomUUID()}`;
  }
  return `client-${Math.random().toString(36).substring(2, 15)}-${Date.now()}`;
}

interface CreateDealResponse {
  id: string;
  title: string;
}

interface DeleteDealResponse {
  isAlreadyDeleted?: boolean;
}

export interface CreateDealPayload {
  title: string;
  budget: number;
  description?: string | null;
  stageId: string;
  priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  customFields?: Record<string, string>;
}

export interface UpdateDealPayload {
  id: string;
  title?: string;
  description?: string | null;
  budget?: number;
  priority?: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  stageId?: string;
  pipelineId?: string;
  companyId?: string | null;
  contactIds?: string[];
  customFields?: Record<string, string>;
  channel?: string | null;
  order?: number;
}

export interface DeleteDealPayload {
  stageId: string;
  dealId: string;
}

type PipelineShape = {
  id: string;
  stages: Array<{ id: string; deals: KanbanDeal[]; [key: string]: unknown }>;
  [key: string]: unknown;
};

function isPipelineShape(data: unknown): data is PipelineShape {
  return (
    typeof data === 'object' &&
    data !== null &&
    'stages' in data &&
    Array.isArray((data as { stages?: unknown }).stages)
  );
}

function addDealToCache(
  old: unknown,
  stageId: string,
  deal: KanbanDeal,
): unknown {
  if (!isPipelineShape(old)) return old;
  return {
    ...old,
    stages: old.stages.map((stage) =>
      stage.id === stageId
        ? { ...stage, deals: [...stage.deals, deal] }
        : stage,
    ),
  };
}

function updateDealInCache(
  old: unknown,
  dealId: string,
  patch: Partial<KanbanDeal>,
): unknown {
  if (!isPipelineShape(old)) return old;

  const sourceStage = old.stages.find((s) =>
    s.deals.some((d) => d.id === dealId),
  );
  if (!sourceStage) return old;

  const originalDeal = sourceStage.deals.find((d) => d.id === dealId);
  if (!originalDeal) return old;

  const updatedDeal: KanbanDeal = { ...originalDeal, ...patch };
  const targetStageId: string = patch.stageId ?? originalDeal.stageId;
  const isMoving: boolean = targetStageId !== sourceStage.id;

  const stages = old.stages.map((stage) => {
    if (stage.id === sourceStage.id) {
      if (isMoving) {
        return {
          ...stage,
          deals: stage.deals.filter((d) => d.id !== dealId),
        };
      }
      return {
        ...stage,
        deals: stage.deals.map((d) => (d.id === dealId ? updatedDeal : d)),
      };
    }

    if (isMoving && stage.id === targetStageId) {
      if (stage.deals.some((d) => d.id === dealId)) return stage;
      return {
        ...stage,
        deals: [...stage.deals, updatedDeal],
      };
    }

    return stage;
  });

  return { ...old, stages };
}

function deleteDealFromCache(old: unknown, dealId: string): unknown {
  if (!isPipelineShape(old)) return old;
  return {
    ...old,
    stages: old.stages.map((stage) => ({
      ...stage,
      deals: stage.deals.filter((d) => d.id !== dealId),
    })),
  };
}

function replaceDealIdInCache(
  old: unknown,
  tempId: string,
  realId: string,
): unknown {
  if (!isPipelineShape(old)) return old;
  return {
    ...old,
    stages: old.stages.map((stage) => ({
      ...stage,
      deals: stage.deals.map((d) =>
        d.id === tempId ? { ...d, id: realId } : d,
      ),
    })),
  };
}
export function useDealMutations(pipelineId: string) {
  const queryClient = useQueryClient();
  const router = useRouter();

  const addDealOptimistic = useDealStore((state) => state.addDealOptimistic);
  const updateDealOptimistic = useDealStore((state) => state.updateDealOptimistic);
  const deleteDealOptimistic = useDealStore((state) => state.deleteDealOptimistic);
  const rollbackOptimisticAction = useDealStore((state) => state.rollbackOptimisticAction);
  const updateDealIdInState = useDealStore((state) => state.updateDealIdInState);
  const clearBackup = useDealStore((state) => state.clearBackup);

  const queryKey = ['pipeline', pipelineId] as const;

  const invalidateBoard = async (): Promise<void> => {
    await queryClient.invalidateQueries({ queryKey });
  };

  const createDeal = useMutation({
    mutationKey: ['deals', 'create', pipelineId],
    mutationFn: async (data: CreateDealPayload): Promise<CreateDealResponse> => {
      const response = await fetch('/api/deals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, pipelineId }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || 'Не удалось создать сделку');
      }
      return response.json();
    },
    onMutate: async (variables: CreateDealPayload) => {
      await queryClient.cancelQueries({ queryKey });

      const previousPipelineData = queryClient.getQueryData(queryKey);
      const temporaryId = generateClientUid();

      const currentStages = useDealStore.getState().stages;
      const targetStage = currentStages.find((s) => s.id === variables.stageId);
      const lastDeal = targetStage?.deals[targetStage.deals.length - 1];
      const nextOrder = lastDeal ? lastDeal.order + 1 : 0;

      const tempDeal: KanbanDeal = {
        id: temporaryId,
        title: variables.title.trim(),
        budget: variables.budget,
        stageId: variables.stageId,
        pipelineId,
        description: null,
        priority: variables.priority || 'MEDIUM',
        order: nextOrder,
        closeDate: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        organizationId: 'current-tenant',
        customFields: variables.customFields || {},
        assigneeId: null,
        companyId: null,
        company: null,
        contacts: [],
        channel: null,
        stageEnteredAt: new Date(),
        assignee: null,
        publicToken: null,
        chatClosedAt: null,
      };

      // 🔧 Обновляем ОБА слоя: Zustand + React Query-кэш.
      addDealOptimistic(variables.stageId, tempDeal);
      queryClient.setQueryData(queryKey, (old) =>
        addDealToCache(old, variables.stageId, tempDeal),
      );

      return { previousPipelineData, temporaryId };
    },
    onSuccess: (serverData, _variables, context) => {
      toast.success('Сделка успешно добавлена');

      if (context?.temporaryId && serverData?.id) {
        // 🔧 Ре-консиляция temp ID в ОБОИХ слоях
        updateDealIdInState(context.temporaryId, serverData.id);
        queryClient.setQueryData(queryKey, (old) =>
          replaceDealIdInCache(old, context.temporaryId!, serverData.id),
        );
      }
    },
    onError: (error: Error, _variables, context) => {
      rollbackOptimisticAction();
      if (context?.previousPipelineData) {
        queryClient.setQueryData(queryKey, context.previousPipelineData);
      }
      toast.error(error.message);
    },
    onSettled: async () => {
      // 🔧 Убрали ручной setPipelineData(getQueryData(...)) и refetchQueries —
      // Zustand уже обновлён оптимистично, и на возврате в раздел
      // KanbanBoard не будет затирать его stale initialData (см. фикс 1).
      await invalidateBoard();
      clearBackup();
      router.refresh();
    },
  });

  const updateDeal = useMutation({
    mutationKey: ['deals', 'update', pipelineId],
    mutationFn: async (data: UpdateDealPayload) => {
      if (data.id.startsWith('client-')) {
        // 🔧 Defense in depth: temp ID не должен уйти в PATCH
        throw new Error('Карточка ещё синхронизируется с сервером, попробуйте через секунду');
      }

      const response = await fetch(`/api/deals/${data.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || 'Ошибка обновления данных');
      }
      return response.json();
    },
    onMutate: async (variables: UpdateDealPayload) => {
      await queryClient.cancelQueries({ queryKey });

      const previousPipelineData = queryClient.getQueryData(queryKey);
      const { id, ...fieldsToUpdate } = variables;

      const fieldsWithDate = {
        ...fieldsToUpdate,
        ...(fieldsToUpdate.stageId ? { stageEnteredAt: new Date() } : {}),
      } as Partial<KanbanDeal>;

      // 🔧 Обновляем ОБА слоя: Zustand + React Query-кэш.
      updateDealOptimistic(id, fieldsWithDate);
      queryClient.setQueryData(queryKey, (old) =>
        updateDealInCache(old, id, fieldsWithDate),
      );

      return { previousPipelineData };
    },
    onSuccess: async (serverResponse) => {
      toast.success('Карточка обновлена');

      if (serverResponse?.data) {
        const updatedDeal = serverResponse.data;

        if (updatedDeal.contacts) {
          updateDealOptimistic(updatedDeal.id, {
            contacts: updatedDeal.contacts,
          });
          queryClient.setQueryData(queryKey, (old) =>
            updateDealInCache(old, updatedDeal.id, {
              contacts: updatedDeal.contacts,
            }),
          );
        }
      }
    },
    onError: (error: Error, _variables, context) => {
      rollbackOptimisticAction();
      if (context?.previousPipelineData) {
        queryClient.setQueryData(queryKey, context.previousPipelineData);
      }
      toast.error(error.message);
    },
    onSettled: async () => {
      await invalidateBoard();
      clearBackup();
      router.refresh();
    },
  });

  const deleteDeal = useMutation({
    mutationKey: ['deals', 'delete', pipelineId],
    mutationFn: async (payload: DeleteDealPayload): Promise<DeleteDealResponse> => {
      const response = await fetch(`/api/deals/${payload.dealId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
      });

      if (response.status === 404) {
        return { isAlreadyDeleted: true };
      }

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || 'Не удалось удалить сделку');
      }
      return response.json();
    },
    onMutate: async (variables: DeleteDealPayload) => {
      await queryClient.cancelQueries({ queryKey });

      const previousPipelineData = queryClient.getQueryData(queryKey);

      deleteDealOptimistic(variables.stageId, variables.dealId);
      queryClient.setQueryData(queryKey, (old) =>
        deleteDealFromCache(old, variables.dealId),
      );

      return { previousPipelineData };
    },
    onSuccess: (data) => {
      if (data?.isAlreadyDeleted) {
        toast.warning('Сделка уже удалена или доступ ограничен. UI синхронизирован.');
      } else {
        toast.success('Сделка удалена');
      }
    },
    onError: (error: Error, _variables, context) => {
      rollbackOptimisticAction();
      if (context?.previousPipelineData) {
        queryClient.setQueryData(queryKey, context.previousPipelineData);
      }
      toast.error(error.message);
    },
    onSettled: async () => {
      await invalidateBoard();
      await queryClient.invalidateQueries({ queryKey: ['pipeline-activity', pipelineId] });
      await queryClient.invalidateQueries({ queryKey: ['pipeline-analytics', pipelineId] });
      clearBackup();
      router.refresh();
    },
  });

  return { createDeal, updateDeal, deleteDeal };
}