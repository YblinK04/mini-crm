'use client';

import { useState } from 'react';
import { Loader2, TrendingUp, Users, Wallet, MessageCircle, AlertCircle, RefreshCw, Target, XCircle, Award } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { MetricCard } from './MetricCards';
import { ChannelStats } from './ChannelStats';
import { usePipelineAnalytics, type AnalyticsFilters,} from './hooks/usePipelineAnalytics';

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

const formatCurrency = (value: number): string =>
  Number.isFinite(value) ? value.toLocaleString('ru-RU') : '0';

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

  const totalBudget = data.stages.reduce((sum, s) => sum + (s.totalBudget || 0), 0);
  const avgBudget = data.totalDeals > 0 ? totalBudget / data.totalDeals : 0;
  const hasActiveFilters = !!(filters.from || filters.to);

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
        <Button size="sm" onClick={applyFilters}>Применить</Button>
        {hasActiveFilters && (
          <>
            <Button variant="ghost" size="sm" onClick={resetFilters}>Сбросить</Button>
            <span className="text-xs text-muted-foreground">
              Период: {filters.from || '...'} — {filters.to || '...'}
            </span>
          </>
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
          value={`${formatCurrency(totalBudget)} ₽`}
          subtitle={`Средний бюджет: ${formatCurrency(avgBudget)} ₽`}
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
          value={data.bestChannel ? (CHANNEL_LABELS[data.bestChannel.channel] || data.bestChannel.channel) : '—'}
          subtitle={data.bestChannel ? `${data.bestChannel.conversion}% конверсия · ${data.bestChannel.total} сделок` : 'Нет данных'}
        />
        <MetricCard
          icon={<XCircle className="h-3.5 w-3.5" />}
          label="Потеряно"
          value={data.lostDeals}
          subtitle={`Не достигли «${data.wonStageName}»`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-4 rounded-xl border border-muted/20 bg-card p-5">
          <div className="flex items-center gap-2">
            <Target className="h-4 w-4 text-primary" />
            <h3 className="text-sm font-semibold">Воронка по этапам</h3>
          </div>
          <div className="space-y-3">
            {data.stages.map((stage) => (
              <div key={stage.id} className="space-y-1.5">
                <div className="flex justify-between items-center text-sm">
                  <span className="font-medium flex items-center gap-1.5">
                    {stage.name}
                    {stage.outcome === 'WON' && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700 bg-emerald-500/10 px-1.5 py-0.5 rounded">
                        <Award className="h-3 w-3" />
                        успех
                      </span>
                    )}
                    {stage.outcome === 'LOST' && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-red-700 bg-red-500/10 px-1.5 py-0.5 rounded">
                        <XCircle className="h-3 w-3" />
                        отказ
                      </span>
                    )}
                  </span>
                  <span className="text-muted-foreground tabular-nums text-xs">
                    {stage.count} ({stage.percentage}%)
                  </span>
                </div>
                <div className="h-2.5 w-full bg-muted rounded-full overflow-hidden">
                  <div
                    className={cn(
                      'h-full transition-all duration-300',
                      stage.outcome === 'WON' && 'bg-emerald-500',
                      stage.outcome === 'LOST' && 'bg-red-500',
                      (!stage.outcome || stage.outcome === 'NONE') && 'bg-primary',
                    )}
                    style={{ width: `${stage.percentage}%` }}
                  />
                </div>
                <div className="text-[10px] text-muted-foreground text-right tabular-nums">
                  {formatCurrency(stage.totalBudget)} ₽
                </div>
              </div>
            ))}
          </div>
        </div>

        <ChannelStats channels={data.channels} />
      </div>
    </div>
  );
}