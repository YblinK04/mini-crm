import { AlertCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { AnalyticsData } from './hooks/usePipelineAnalytics';

interface ChannelStatsProps {
  channels: AnalyticsData['channels'];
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

const CONVERSION_HIGH = 50;
const CONVERSION_MEDIUM = 25;

const formatCurrency = (value: number): string => {
  if (!Number.isFinite(value)) return '0';
  return value.toLocaleString('ru-RU');
};

export function ChannelStats({ channels }: ChannelStatsProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Эффективность каналов</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {channels.length === 0 && (
          <div className="text-center py-8 text-sm text-muted-foreground flex items-center gap-2 justify-center">
            <AlertCircle className="h-4 w-4" />
            Нет данных по каналам
          </div>
        )}
        {channels.map((ch) => (
          <div
            key={ch.channel}
            className="p-3 border rounded-xl space-y-2 bg-card"
          >
            <div className="flex justify-between items-center">
              <span className="font-semibold text-sm">
                {CHANNEL_LABELS[ch.channel] || ch.channel}
              </span>
              <span
                className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                  ch.conversion >= CONVERSION_HIGH
                    ? 'text-emerald-600 bg-emerald-500/10'
                    : ch.conversion >= CONVERSION_MEDIUM
                      ? 'text-amber-600 bg-amber-500/10'
                      : 'text-muted-foreground bg-muted'
                }`}
              >
                {ch.conversion}%
              </span>
            </div>
            <div className="flex justify-between text-[11px] text-muted-foreground tabular-nums">
              <span>
                Всего: {ch.total} · дошло: {ch.success}
              </span>
              <span>{formatCurrency(ch.totalBudget)} ₽</span>
            </div>
            <div className="h-1.5 w-full bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-500"
                style={{ width: `${Math.min(ch.conversion, 100)}%` }}
              />
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}