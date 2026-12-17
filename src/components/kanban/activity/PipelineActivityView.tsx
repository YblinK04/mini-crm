'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Loader2, Plus, Pencil, Trash2, PlusCircle, MessageSquare,
  ArrowRightLeft, Wallet, CheckCircle2, ListTodo, Flag, FileText,
  MessagesSquare, Archive, Download,
} from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { ClearHistoryDialog } from '@/components/shared/ClearHistoryDialog';
import { ActivityItem } from './activity-item';
import { toast } from 'sonner';

interface ActivityEvent {
  id: string;
  action: string;
  content: string | null;
  metadata: any;
  createdAt: string;
  source: 'system' | 'manager';
  user: { id: string; name: string | null; email: string; role: 'OWNER' | 'ADMIN' | 'MANAGER' } | null;
  deal: { id: string; title: string } | null;
}

interface ActivityResponse {
  pipeline: { id: string; name: string };
  events: ActivityEvent[];
}

const PIPELINE_ACTIONS: Record<string, { label: string; icon: any; color: string }> = {
  PIPELINE_CREATED: { label: 'Создана воронка', icon: PlusCircle, color: 'bg-emerald-500/10 text-emerald-600' },
  PIPELINE_DELETED: { label: 'Удалена воронка', icon: Trash2, color: 'bg-red-500/10 text-red-600' },
  STAGE_CREATED: { label: 'Создан этап', icon: Plus, color: 'bg-emerald-500/10 text-emerald-600' },
  STAGE_UPDATED: { label: 'Изменён этап', icon: Pencil, color: 'bg-amber-500/10 text-amber-600' },
  STAGE_DELETED: { label: 'Удалён этап', icon: Trash2, color: 'bg-red-500/10 text-red-600' },
  DEAL_DELETED: { label: 'Удалена сделка', icon: Trash2, color: 'bg-red-500/10 text-red-600' }, 
};

const DEAL_ACTIONS: Record<string, { icon: any; color: string }> = {
  NOTE: { icon: MessageSquare, color: 'bg-primary/10 text-primary' },
  NOTE_ADDED: { icon: MessageSquare, color: 'bg-primary/10 text-primary' },
  DEAL_CREATED: { icon: PlusCircle, color: 'bg-emerald-500/10 text-emerald-600' },
  TITLE_CHANGED: { icon: Pencil, color: 'bg-amber-500/10 text-amber-600' },
  BUDGET_CHANGED: { icon: Wallet, color: 'bg-amber-500/10 text-amber-600' },
  PRIORITY_CHANGED: { icon: Flag, color: 'bg-orange-500/10 text-orange-600' },
  DESCRIPTION_CHANGED: { icon: FileText, color: 'bg-muted text-muted-foreground' },
  STAGE_CHANGED: { icon: ArrowRightLeft, color: 'bg-blue-500/10 text-blue-600' },
  CHANNEL_CHANGED: { icon: MessagesSquare, color: 'bg-blue-500/10 text-blue-600' },
  TASK_CREATED: { icon: ListTodo, color: 'bg-blue-500/10 text-blue-600' },
  TASK_COMPLETED: { icon: CheckCircle2, color: 'bg-emerald-500/10 text-emerald-600' },
  TASK_DELETED: { icon: Trash2, color: 'bg-red-500/10 text-red-600' },
  DEAL_ARCHIVED: { icon: Archive, color: 'bg-red-500/10 text-red-600' },
};

function renderPipelineEvent(evt: ActivityEvent) {
  const meta = evt.metadata ?? {};
  switch (evt.action) {
    case 'PIPELINE_CREATED': return `Создана воронка «${meta.name ?? '—'}»`;
    case 'PIPELINE_DELETED': return `Удалена воронка «${meta.name ?? '—'}»`;
    case 'STAGE_CREATED': return `Создан этап «${meta.name ?? '—'}»`;
    case 'STAGE_UPDATED':
      if (meta.fromName && meta.toName && meta.fromName !== meta.toName) {
        return `Этап переименован: «${meta.fromName}» → «${meta.toName}»`;
      }
      return `Изменён этап «${meta.toName ?? meta.fromName ?? '—'}»`;
    case 'STAGE_DELETED': return `Удалён этап «${meta.name ?? '—'}»`;
    
    // ✅ НОВЫЙ CASE для DEAL_DELETED
    case 'DEAL_DELETED': {
      const parts = [`Удалена сделка «${meta.dealTitle ?? '—'}»`];
      if (meta.blocked) {
        parts.push(`(контакт${meta.blockedContactIds?.length > 1 ? 'ы' : ''} заблокирован${meta.blockedContactIds?.length > 1 ? 'ы' : ''})`);
      }
      return parts.join(' ');
    }
    
    default: return evt.action;
  }
}

export function PipelineActivityView({ pipelineId }: { pipelineId: string }) {
  const queryClient = useQueryClient();
  const [clearOpen, setClearOpen] = useState(false);

  const { data, isLoading } = useQuery<ActivityResponse>({
    queryKey: ['pipeline-activity', pipelineId],
    queryFn: async () => {
      const res = await fetch(`/api/pipelines/${pipelineId}/activity`);
      if (!res.ok) throw new Error('Failed to load activity');
      return res.json();
    },
  });

  const handleClear = async (mode: 'archive' | 'delete') => {
    try {
      const res = await fetch(`/api/pipelines/${pipelineId}/activity?mode=${mode}`, { method: 'DELETE' });
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || 'Ошибка очистки');
      }
      toast.success(mode === 'archive' ? 'История архивирована' : 'История удалена');
      queryClient.invalidateQueries({ queryKey: ['pipeline-activity', pipelineId] });
    } catch (error) {
      console.error('[CLEAR_PIPELINE_HISTORY_ERROR]', error);
      toast.error(error instanceof Error ? error.message : 'Не удалось очистить историю');
      throw error;
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!data || !data.events) return null;

  const pipelineEvents = data.events.filter((e) => e.source === 'system');
  const dealEvents = data.events.filter((e) => e.source === 'manager');

  return (
    <>
      <Tabs defaultValue="pipeline" className="w-full space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <TabsList className="grid w-[400px] max-w-full grid-cols-2">
            <TabsTrigger value="pipeline">
              Воронка ({pipelineEvents.length})
            </TabsTrigger>
            <TabsTrigger value="deals">
              Сделки ({dealEvents.length})
            </TabsTrigger>
          </TabsList>

          <div className="flex items-center gap-2">
            <Button asChild variant="outline" size="sm" className="gap-2">
              <a href={`/api/pipelines/${pipelineId}/activity/export`} download>
                <Download className="h-4 w-4" />
                <span className="hidden sm:inline">Экспорт</span>
              </a>
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="gap-2 text-destructive hover:text-destructive hover:bg-destructive/10"
              onClick={() => setClearOpen(true)}
            >
              <Trash2 className="h-4 w-4" />
              <span className="hidden sm:inline">Очистить</span>
            </Button>
          </div>
        </div>

        <TabsContent value="pipeline" className="space-y-4 mt-4">
          {pipelineEvents.length === 0 ? (
            <div className="text-center py-12 text-sm text-muted-foreground">
              Пока нет изменений в воронке
            </div>
          ) : (
            pipelineEvents.map((evt) => {
              const config = PIPELINE_ACTIONS[evt.action] ?? PIPELINE_ACTIONS.STAGE_UPDATED;
              const userName = evt.user?.name || evt.user?.email || 'Система';

              return (
                <ActivityItem
                  key={evt.id}
                  id={evt.id}
                  userName={userName}
                  userRole={evt.user?.role ?? null}
                  createdAt={evt.createdAt}
                  icon={config.icon}
                  iconColor={config.color}
                >
                  {renderPipelineEvent(evt)}
                </ActivityItem>
              );
            })
          )}
        </TabsContent>

        <TabsContent value="deals" className="space-y-4 mt-4">
          {dealEvents.length === 0 ? (
            <div className="text-center py-12 text-sm text-muted-foreground">
              Пока нет изменений в сделках
            </div>
          ) : (
            dealEvents.map((evt) => {
              const eventType = evt.action || 'NOTE_ADDED';
              const config = DEAL_ACTIONS[eventType] ?? DEAL_ACTIONS.NOTE_ADDED;
              const userName = evt.user?.name || evt.user?.email || 'Пользователь';

              const title = evt.deal
                ? `Сделка: «${evt.deal.title}»`
                : 'Сделка удалена';

              return (
                <ActivityItem
                  key={evt.id}
                  id={evt.id}
                  userName={userName}
                  userRole={evt.user?.role ?? null}
                  createdAt={evt.createdAt}
                  icon={config.icon}
                  iconColor={config.color}
                  title={title}
                  isDealDeleted={!evt.deal}
                >
                  {evt.content || 'Действие выполнено'}
                </ActivityItem>
              );
            })
          )}
        </TabsContent>
      </Tabs>

      <ClearHistoryDialog
        open={clearOpen}
        onOpenChange={setClearOpen}
        onConfirm={handleClear}
      />
    </>
  );
}