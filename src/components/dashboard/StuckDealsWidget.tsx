'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, Clock, RefreshCw } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { STUCK_THRESHOLD_DAYS } from '@/lib/stuck-deals';

const MAX_VISIBLE_DEALS = 5;
const REFRESH_INTERVAL_MS = 5 * 60 * 1000;
const STALE_TIME_MS = 3 * 60 * 1000;

interface StuckDeal {
  id: string;
  title: string;
  contactName: string | null;
  pipelineName: string;
  pipelineId: string;
  isInbox: boolean;
  stageName: string;
  daysStuck: number;
}

interface StuckResponse {
  count: number;
  deals: StuckDeal[];
}

export function StuckDealsWidget() {
  const { data, isLoading, isError, error, refetch } = useQuery<StuckResponse>({
    queryKey: ['deals-stuck'],
    queryFn: async () => {
      console.log('[StuckDealsWidget] Fetching stuck deals...');
      const res = await fetch('/api/deals/stuck');
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Ошибка загрузки: ${res.status}`);
      }
      const newData = await res.json();
      console.log('[StuckDealsWidget] Received:', newData);
      return newData;
    },
    refetchInterval: REFRESH_INTERVAL_MS,
    staleTime: STALE_TIME_MS,
  });

  // При загрузке показываем лоадер
  if (isLoading) {
    return (
      <Card className="border-amber-500/20 bg-amber-500/5">
        <CardContent className="flex items-center justify-center py-6">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Clock className="h-4 w-4 animate-spin" />
            Загрузка зависших сделок...
          </div>
        </CardContent>
      </Card>
    );
  }

  // При ошибке показываем сообщение
  if (isError) {
    console.error('[StuckDealsWidget] Error:', error);
    return (
      <Card className="border-destructive/20 bg-destructive/5">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2 text-destructive">
            <AlertTriangle className="h-4 w-4" />
            Зависшие сделки
          </CardTitle>
        </CardHeader>
        <CardContent className="flex items-center gap-2 py-4 text-xs text-destructive">
          <span className="flex-1">Не удалось загрузить</span>
          <Button
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-xs"
            onClick={() => refetch()}
          >
            <RefreshCw className="h-3 w-3" />
          </Button>
        </CardContent>
      </Card>
    );
  }

  // Если данных нет — показываем пустое состояние
  if (!data || data.count === 0) {
    console.log('[StuckDealsWidget] No stuck deals found');
    return (
      <Card className="border-muted/20 bg-muted/5">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2 text-muted-foreground">
            <Clock className="h-4 w-4" />
            Зависшие сделки
            <span className="ml-auto text-[10px] font-normal">
              Всё хорошо!
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col items-center justify-center py-8 text-center">
          <Clock className="h-8 w-8 text-muted-foreground/30 mb-2" />
          <p className="text-sm text-muted-foreground">
            Нет зависших сделок
          </p>
          <p className="text-xs text-muted-foreground/60 mt-1">
            Все сделки движутся вовремя
          </p>
        </CardContent>
      </Card>
    );
  }

  const visible = data.deals.slice(0, MAX_VISIBLE_DEALS);
  const hasMore = data.count > visible.length;

  return (
    <Card className="border-amber-500/20 bg-amber-500/5">
      <CardHeader className="pb-3">
        <CardTitle className="text-sm flex items-center gap-2 text-amber-700 dark:text-amber-500">
          <AlertTriangle className="h-4 w-4" aria-hidden="true" />
          Зависшие сделки · {data.count}
          <span className="ml-auto text-[10px] font-normal text-muted-foreground">
            &gt; {STUCK_THRESHOLD_DAYS} дн. без движения
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {visible.map((deal) => (
          <Link
            key={deal.id}
            href={deal.isInbox ? '/inbox-pipeline' : `/pipelines/${deal.pipelineId}`}
            className="flex items-center gap-3 p-2 rounded-lg hover:bg-background transition-colors group"
          >
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium truncate">
                {deal.contactName || deal.title}
              </div>
              <div className="text-[11px] text-muted-foreground truncate">
                {deal.pipelineName} · {deal.stageName}
              </div>
            </div>
            <div className="flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-500 shrink-0">
              <Clock className="h-3 w-3" aria-hidden="true" />
              {deal.daysStuck > 0 ? `${deal.daysStuck} дн.` : '< 1 дн.'}
            </div>
            <ArrowRight className="h-3.5 w-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" aria-hidden="true" />
          </Link>
        ))}

        {hasMore && (
          <div className="pt-2 border-t">
            <Button asChild variant="ghost" size="sm" className="w-full text-xs h-8 gap-1">
              <Link href="/pipelines">
                Показать ещё {data.count - visible.length}
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}