'use client';

import { useState } from 'react';
import { Loader2, TrendingUp, Users, Wallet, MessageCircle, AlertCircle, RefreshCw, Target, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MetricCard } from './MetricCards';
import { StageFunnel } from './StageFunnel';
import { ChannelStats } from './ChannelStats';
import { usePipelineAnalytics, type AnalyticsFilters } from './hooks/usePipelineAnalytics';

interface PipelineAnalyticsProps {
  pipelineId: string;
}

const CHANNEL_LABELS: Record<string, string> = {
  TELEGRAM: 'Telegram',
  WHATSAPP: 'WhatsApp',
  EMAIL: 'Email',
  PHONE: 'Телефон',
  MEETING: 'Встреча',
  CRM_CHAT: 'Чат CRM',
  WEB: 'Mini App / Веб-чат',  
  NOT_SPECIFIED: 'Не указан',
};

const formatCurrency = (value: number): string => {
  if (!Number.isFinite(value)) return '0';
  return value.toLocaleString('ru-RU');
};

export function PipelineAnalytics({ pipelineId }: PipelineAnalyticsProps) {
  const [filters, setFilters] = useState<AnalyticsFilters>({});
  const [tempFrom, setTempFrom] = useState('');
  const [tempTo, setTempTo] = useState('');

  const { data, isLoading, isError, error, refetch } = usePipelineAnalytics(pipelineId, filters);

  const applyFilters = () => {
    setFilters({
      from: tempFrom || undefined,
      to: tempTo || undefined,
    });
  };

  const resetFilters = () => {
    setTempFrom('');
    setTempTo('');
    setFilters({});
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3 text-center">
        <AlertCircle className="h-8 w-8 text-destructive" />
        <div>
          <p className="text-sm font-medium">Не удалось загрузить аналитику</p>
          <p className="text-xs text-muted-foreground mt-1">{error?.message}</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()} className="gap-2">
          <RefreshCw className="h-3.5 w-3.5" />
          Повторить
        </Button>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-6">
      <div className="flex items-end gap-3 flex-wrap">
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">С даты</label>
          <input
            type="date"
            value={tempFrom}
            onChange={(e) => setTempFrom(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs text-muted-foreground">По дату</label>
          <input
            type="date"
            value={tempTo}
            onChange={(e) => setTempTo(e.target.value)}
            className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          />
        </div>
        <Button size="sm" onClick={applyFilters}>
          Применить
        </Button>
        {(filters.from || filters.to) && (
          <Button variant="ghost" size="sm" onClick={resetFilters}>
            Сбросить
          </Button>
        )}
        {(filters.from || filters.to) && (
          <span className="text-xs text-muted-foreground">
            Период: {filters.from || '...'} — {filters.to || '...'}
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <MetricCard
          icon={<Users className="h-3.5 w-3.5" />}
          label="Всего сделок"
          value={data.totalDeals}
          subtitle={`Успешных: ${data.successCount}`}
        />
        <MetricCard
          icon={<Wallet className="h-3.5 w-3.5" />}
          label="Деньги в работе"
          value={`${formatCurrency(data.stages.reduce((s, x) => s + (x.totalBudget || 0), 0))} ₽`}
          subtitle={`Средний бюджет: ${formatCurrency(
            data.totalDeals > 0
              ? data.stages.reduce((s, x) => s + (x.totalBudget || 0), 0) / data.totalDeals
              : 0
          )} ₽`}
        />
        <MetricCard
          icon={<TrendingUp className="h-3.5 w-3.5" />}
          label="Средний чек"
          value={`${formatCurrency(data.avgCheck)} ₽`}
          subtitle={`По ${data.successCount} успешным сделкам`}
        />
        <MetricCard
          icon={<MessageCircle className="h-3.5 w-3.5" />}
          label="Лучший канал"
          value={
            data.bestChannel
              ? CHANNEL_LABELS[data.bestChannel.channel] || data.bestChannel.channel
              : '—'
          }
          subtitle={
            data.bestChannel
              ? `${data.bestChannel.conversion}% конверсия · ${data.bestChannel.total} сделок`
              : 'Нет данных'
          }
        />
        <MetricCard
          icon={<XCircle className="h-3.5 w-3.5" />}
          label="Потеряно"
          value={data.lostDeals}
          subtitle={`Не достигли «${data.finalStageName}»`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <StageFunnel stages={data.stages} />
        <ChannelStats channels={data.channels} />
      </div>
    </div>
  );
}