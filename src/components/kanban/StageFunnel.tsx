import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { AnalyticsData } from './hooks/usePipelineAnalytics';

interface StageFunnelProps {
  stages: AnalyticsData['stages'];
}

const formatCurrency = (value: number): string => {
  if (!Number.isFinite(value)) return '0';
  return value.toLocaleString('ru-RU');
};

export function StageFunnel({ stages }: StageFunnelProps) {
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle className="text-base">Распределение по этапам</CardTitle>
          <p className="text-xs text-muted-foreground mt-1">
            Процент от общего числа сделок
          </p>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {stages.map((stage) => (
          <div key={stage.id} className="space-y-1">
            <div className="flex justify-between text-sm">
              <span className="font-medium">{stage.name}</span>
              <span className="text-muted-foreground tabular-nums">
                {stage.count} ({stage.percentage}%)
              </span>
            </div>
            <div className="h-2.5 w-full bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-primary transition-all"
                style={{ width: `${Math.min(stage.percentage, 100)}%` }}
              />
            </div>
            <div className="text-[10px] text-muted-foreground text-right tabular-nums">
              {formatCurrency(stage.totalBudget)} ₽
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}