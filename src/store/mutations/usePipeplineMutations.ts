'use client';

import { useRouter } from 'next/navigation'; 
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

export function usePipelineMutations(currentPipelineId?: string) {
  const queryClient = useQueryClient();
  const router = useRouter(); 

  const createPipeline = useMutation({
    mutationKey: ['pipelines', 'create'],
    mutationFn: async (data: { name: string }) => {
      const response = await fetch('/api/pipelines', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: data.name.trim() }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || 'Не удалось создать воронку продаж');
      }
      return response.json();
    },
    onSuccess: async (newPipeline) => {
      toast.success(`Воронка "${newPipeline.name}" успешно создана!`);
      await queryClient.invalidateQueries({ queryKey: ['pipelines'], exact: false });
    },
    onError: (error: Error) => toast.error(error.message || 'Ошибка при создании воронки'),
  });

  const deletePipeline = useMutation({
    mutationFn: async (pipelineId: string) => {
      const response = await fetch(`/api/pipelines/${pipelineId}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || 'Не удалось удалить воронку');
      }
      return response.json();
    },
    onSuccess: async (_, deletedPipelineId) => {
      toast.success('Воронка удалена');

      await queryClient.invalidateQueries({ queryKey: ['pipelines'], exact: false });

      if (currentPipelineId === deletedPipelineId) {
        router.push('/dashboard');
      }
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Ошибка при удалении воронки');
    },
  });

  return { createPipeline, deletePipeline }; 
}