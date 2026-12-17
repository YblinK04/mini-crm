'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Inbox, Loader2, TrendingUp, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

type Period = 'day' | 'week' | 'month';

interface Stats {
  period: Period;
  inInboxNow: number;
  incomingInPeriod: number;
  totalCreatedInPeriod: number;
}

const PERIOD_OPTIONS: { value: Period; label: string; fullLabel: string }[] = [
  { value: 'day', label: '24ч', fullLabel: 'за 24 часа' },
  { value: 'week', label: '7д', fullLabel: 'за 7 дней' },
  { value: 'month', label: '30д', fullLabel: 'за 30 дней' },
];

export function IncomingLeadsWidget() {
  const [period, setPeriod] = useState<Period>('week');

  const { data, isLoading } = useQuery<Stats>({
    queryKey: ['inbox-stats', period],
    queryFn: async () => {
      const res = await fetch(`/api/inbox-pipeline/stats?period=${period}`);
      if (!res.ok) throw new Error('Failed to load');
      return res.json();
    },
    refetchInterval: 3000,
  });

  const currentPeriod = PERIOD_OPTIONS.find((p) => p.value === period)!;

  return (
    <Card className="border-none shadow-sm bg-background">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Inbox className="h-4 w-4 text-primary" aria-hidden="true" />
            Входящие заявки
          </CardTitle>
          <div
            className="flex items-center gap-0.5 bg-muted rounded-lg p-0.5"
            role="tablist"
            aria-label="Выбор периода"
          >
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                role="tab"
                aria-selected={period === opt.value}
                onClick={() => setPeriod(opt.value)}
                className={cn(
                  'text-[10px] font-medium px-2 py-1 rounded-md transition-colors',
                  period === opt.value
                    ? 'bg-background text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex justify-center py-6">
            <Loader2
              className="h-5 w-5 animate-spin text-muted-foreground"
              aria-hidden="true"
            />
          </div>
        ) : data ? (
          <div className="space-y-3">
            <div>
              <div className="text-3xl font-bold tabular-nums leading-none">
                {data.incomingInPeriod}
              </div>
              <div className="text-[11px] text-muted-foreground mt-1">
                пришло {currentPeriod.fullLabel}
              </div>
            </div>

            <div className="pt-3 border-t border-muted/50 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">
                  Сейчас в «Входящих»
                </span>
                <span className="font-semibold tabular-nums">
                  {data.inInboxNow}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground flex items-center gap-1">
                  <TrendingUp className="h-3 w-3" aria-hidden="true" />
                  Всего новых сделок
                </span>
                <span className="font-medium text-muted-foreground tabular-nums">
                  {data.totalCreatedInPeriod}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 text-xs text-muted-foreground py-4">
            <AlertCircle className="h-4 w-4" aria-hidden="true" />
            Нет данных
          </div>
        )}
      </CardContent>
    </Card>
  );
}