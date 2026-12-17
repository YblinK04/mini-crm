'use client';

import { useQuery } from '@tanstack/react-query';

interface StageStat {
  id: string;
  name: string;
  order: number;
  outcome: 'NONE' | 'WON' | 'LOST' | null;
  count: number;
  totalBudget: number;
  percentage: number;
}

interface ChannelStat {
  channel: string;
  total: number;
  success: number;
  lost: number; 
  conversion: number;
  totalBudget: number;
}

export interface AnalyticsData {
  totalDeals: number;
  successCount: number;
  successBudget: number;
  avgCheck: number;
  lostDeals: number;
  wonStageName: string; 
  lostStageName: string | null; 
  stages: StageStat[];
  channels: ChannelStat[];
  bestChannel: ChannelStat | null;
}

export interface AnalyticsFilters {
  from?: string;
  to?: string;
}

export function usePipelineAnalytics(pipelineId: string, filters: AnalyticsFilters = {}) {
  return useQuery<AnalyticsData>({
    queryKey: ['pipeline-analytics', pipelineId, filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.from) params.set('from', filters.from);
      if (filters.to) params.set('to', filters.to);
      const query = params.toString();
      
      const res = await fetch(`/api/pipelines/${pipelineId}/analytics${query ? `?${query}` : ''}`);
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Ошибка загрузки: ${res.status}`);
      }
      return res.json();
    },
  });
}