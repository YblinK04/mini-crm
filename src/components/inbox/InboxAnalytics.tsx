'use client';

import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Globe, Loader2, AlertCircle, RefreshCw, ChevronUp, ChevronDown } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

const MAX_VISIBLE_SOURCES = 6;
const STORAGE_KEY = 'inbox-analytics-collapsed';

type Period = 'day' | 'week' | 'month' | 'all';

const PERIOD_LABELS: Record<Period, string> = {
  day: 'День',
  week: 'Неделя',
  month: 'Месяц',
  all: 'Всё время',
};

const VALID_PERIODS: Period[] = ['day', 'week', 'month', 'all'];

interface SourceStat {
  source: string;
  count: number;
  percentage: number;
  totalBudget: number;
}

interface InboxAnalyticsResponse {
  total: number;
  sources: SourceStat[];
}

const formatCurrency = (value: number): string => {
  if (!Number.isFinite(value)) return '0';
  return value.toLocaleString('ru-RU');
};

export function InboxAnalytics() {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [period, setPeriod] = useState<Period>('week');
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const savedCollapsed = localStorage.getItem(STORAGE_KEY);
    if (savedCollapsed === 'true') setIsCollapsed(true);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) localStorage.setItem(STORAGE_KEY, String(isCollapsed));
  }, [isCollapsed, hydrated]);

  const { data, isLoading, isFetching, isError, error, refetch } = useQuery<InboxAnalyticsResponse>({
    queryKey: ['inbox-pipeline-analytics', period],
    queryFn: async () => {
      const res = await fetch(`/api/inbox-pipeline/analytics?period=${period}`);
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Ошибка: ${res.status}`);
      }
      return res.json();
    },
    staleTime: 5 * 60 * 1000,
  });

  const toggleCollapse = () => setIsCollapsed((prev) => !prev);

  if (!hydrated || isLoading) {
    return (
      <Card className="border-none shadow-sm bg-background">
        <CardContent className="flex items-center justify-center py-6">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  if (isError) {
    return (
      <Card className="border-none shadow-sm bg-background">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Globe className="h-4 w-4 text-primary" aria-hidden="true" />
            Откуда приходят заявки
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col items-center justify-center py-6 gap-3 text-center">
          <AlertCircle className="h-6 w-6 text-destructive" />
          <div>
            <p className="text-sm font-medium">Не удалось загрузить аналитику</p>
            <p className="text-xs text-muted-foreground mt-1">{error?.message}</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => refetch()} className="gap-2">
            <RefreshCw className="h-3.5 w-3.5" />
            Повторить
          </Button>
        </CardContent>
      </Card>
    );
  }

  const hasData = data && data.sources && data.sources.length > 0;
  const visibleSources = hasData ? data.sources.slice(0, MAX_VISIBLE_SOURCES) : [];
  const hasMore = hasData && data.sources.length > visibleSources.length;

  return (
    <Card className="border-none shadow-sm bg-background relative">
      {isFetching && (
        <div className="absolute inset-0 bg-background/60 backdrop-blur-[1px] z-10 flex items-center justify-center rounded-xl">
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        </div>
      )}

      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <CardTitle className="text-sm flex items-center gap-2">
            <Globe className="h-4 w-4 text-primary" aria-hidden="true" />
            Откуда приходят заявки
            <span className="ml-auto text-[11px] font-normal text-muted-foreground tabular-nums">
              {hasData ? `Всего: ${data.total}` : 'Нет данных'}
            </span>
          </CardTitle>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 text-muted-foreground hover:text-foreground"
            onClick={toggleCollapse}
            aria-label={isCollapsed ? 'Развернуть' : 'Свернуть'}
            title={isCollapsed ? 'Развернуть' : 'Свернуть'}
          >
            {isCollapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
          </Button>
        </div>

        {/* Кнопки периодов ВСЕГДА видны, если не свёрнуто */}
        {!isCollapsed && (
          <div className="flex gap-1 mt-3">
            {VALID_PERIODS.map((p) => (
              <Button
                key={p}
                variant={period === p ? 'default' : 'ghost'}
                size="sm"
                className="h-7 text-xs"
                onClick={() => setPeriod(p)}
              >
                {PERIOD_LABELS[p]}
              </Button>
            ))}
          </div>
        )}
      </CardHeader>

      {!isCollapsed && (
        <CardContent>
          {hasData ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {visibleSources.map((src) => (
                  <div key={src.source} className="rounded-lg border bg-card p-3 space-y-1">
                    <div className="text-xs font-medium truncate" title={src.source}>
                      {src.source}
                    </div>
                    <div className="text-lg font-bold tabular-nums leading-none">
                      {src.count}
                    </div>
                    <div className="text-[10px] text-muted-foreground tabular-nums">
                      {src.percentage}% · {formatCurrency(src.totalBudget)} ₽
                    </div>
                  </div>
                ))}
              </div>
              {hasMore && (
                <p className="text-[10px] text-muted-foreground mt-2 text-center">
                  и ещё {data.sources.length - visibleSources.length} менее популярных источников
                </p>
              )}
            </>
          ) : (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <Globe className="h-8 w-8 text-muted-foreground/30 mb-2" />
              <p className="text-sm text-muted-foreground">
                Нет данных за выбранный период
              </p>
              <p className="text-xs text-muted-foreground/60 mt-1">
                Попробуйте другой период или добавьте новые заявки
              </p>
            </div>
          )}
        </CardContent>
      )}
    </Card>
  );
}