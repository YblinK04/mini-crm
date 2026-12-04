'use client';

import { useQuery } from '@tanstack/react-query';
import {
  Loader2, Plus, Pencil, Trash2, PlusCircle, MessageSquare,
  ArrowRightLeft, Wallet, CheckCircle2, ListTodo, Flag, FileText,
  MessagesSquare, Archive,
} from 'lucide-react';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';

type Role = 'OWNER' | 'ADMIN' | 'MANAGER';

interface ActivityEvent {
  id: string;
  action: string;
  content: string | null;
  metadata: any;
  createdAt: string;
  source: 'system' | 'manager';
  user: { id: string; name: string | null; email: string; role: Role } | null;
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
};

const DEAL_ACTIONS: Record<string, { icon: any; color: string }> = {
  NOTE: { icon: MessageSquare, color: 'bg-primary/10 text-primary' },
  NOTE_ADDED: { icon: MessageSquare, color: 'bg-primary/10 text-primary' }, // <-- Добавили для заметок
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

function roleLabel(role: Role): string {
  if (role === 'OWNER') return 'Владелец';
  if (role === 'ADMIN') return 'Админ';
  return 'Менеджер';
}

function renderPipelineEvent(evt: ActivityEvent) {
  const meta = evt.metadata ?? {};
  switch (evt.action) {
    case 'PIPELINE_CREATED':
      return `Создана воронка «${meta.name ?? '—'}»`;
    case 'PIPELINE_DELETED':
      return `Удалена воронка «${meta.name ?? '—'}»`;
    case 'STAGE_CREATED':
      return `Создан этап «${meta.name ?? '—'}»`;
    case 'STAGE_UPDATED':
      if (meta.fromName && meta.toName && meta.fromName !== meta.toName) {
        return `Этап переименован: «${meta.fromName}» → «${meta.toName}»`;
      }
      return `Изменён этап «${meta.toName ?? meta.fromName ?? '—'}»`;
    case 'STAGE_DELETED':
      return `Удалён этап «${meta.name ?? '—'}»`;
    default:
      return evt.action;
  }
}

export function PipelineActivityView({ pipelineId }: { pipelineId: string }) {
  const { data, isLoading } = useQuery<ActivityResponse>({
    queryKey: ['pipeline-activity', pipelineId],
    queryFn: async () => {
      const res = await fetch(`/api/pipelines/${pipelineId}/activity`);
      if (!res.ok) throw new Error('Failed to load activity');
      return res.json();
    },
  });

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
    <Tabs defaultValue="pipeline" className="w-full">
      <TabsList className="grid w-[400px] max-w-full grid-cols-2 mb-6">
        <TabsTrigger value="pipeline">
          Воронка ({pipelineEvents.length})
        </TabsTrigger>
        <TabsTrigger value="deals">
          Сделки ({dealEvents.length})
        </TabsTrigger>
      </TabsList>

      <TabsContent value="pipeline" className="space-y-4">
        {pipelineEvents.length === 0 ? (
          <div className="text-center py-12 text-sm text-muted-foreground">
            Пока нет изменений в воронке
          </div>
        ) : (
          pipelineEvents.map((evt) => {
            const config = PIPELINE_ACTIONS[evt.action] ?? PIPELINE_ACTIONS.STAGE_UPDATED;
            const Icon = config.icon;
            const userName = evt.user?.name || evt.user?.email || 'Система';
            const initial = userName.charAt(0).toUpperCase();

            return (
              <div key={evt.id} className="flex gap-3">
                <div className="shrink-0 relative">
                  <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center text-xs font-semibold">
                    {initial}
                  </div>
                  <div className={cn('absolute -bottom-1 -right-1 h-4 w-4 rounded-full flex items-center justify-center ring-2 ring-background', config.color)}>
                    <Icon className="h-2.5 w-2.5" aria-hidden="true" />
                  </div>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold truncate">{userName}</span>
                    {evt.user && (
                      <span className="text-[10px] uppercase tracking-wider font-bold text-muted-foreground/60 bg-muted/50 px-1.5 py-0.5 rounded">
                        {roleLabel(evt.user.role)}
                      </span>
                    )}
                    <span className="text-[10px] text-muted-foreground/60 ml-auto tabular-nums">
                      {format(new Date(evt.createdAt), 'd MMM, HH:mm', { locale: ru })}
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1 break-words">
                    {renderPipelineEvent(evt)}
                  </p>
                </div>
              </div>
            );
          })
        )}
      </TabsContent>

      <TabsContent value="deals" className="space-y-4">
        {dealEvents.length === 0 ? (
          <div className="text-center py-12 text-sm text-muted-foreground">
            Пока нет изменений в сделках
          </div>
        ) : (
          dealEvents.map((evt) => {
            const eventType = evt.action || 'NOTE_ADDED';
            const config = DEAL_ACTIONS[eventType] ?? DEAL_ACTIONS.NOTE_ADDED;
            const Icon = config.icon;
            const userName = evt.user?.name || evt.user?.email || 'Пользователь';
            const initial = userName.charAt(0).toUpperCase();

            return (
              <div key={evt.id} className="flex gap-3">
                <div className="shrink-0 relative">
                  <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center text-xs font-semibold">
                    {initial}
                  </div>
                  <div className={cn('absolute -bottom-1 -right-1 h-4 w-4 rounded-full flex items-center justify-center ring-2 ring-background', config.color)}>
                    <Icon className="h-2.5 w-2.5" aria-hidden="true" />
                  </div>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-semibold truncate">{userName}</span>
                    {evt.user && (
                      <span className="text-[10px] uppercase tracking-wider font-bold text-muted-foreground/60 bg-muted/50 px-1.5 py-0.5 rounded">
                        {roleLabel(evt.user.role)}
                      </span>
                    )}
                    <span className="text-[10px] text-muted-foreground/60 ml-auto tabular-nums">
                      {format(new Date(evt.createdAt), 'd MMM, HH:mm', { locale: ru })}
                    </span>
                  </div>
                  {evt.deal && (
                    <p className="text-[11px] font-medium text-foreground/70 mt-0.5 truncate">
                      Сделка: «{evt.deal.title}»
                    </p>
                  )}
                  {evt.content && (
                    <p className="text-xs text-muted-foreground mt-0.5 break-words whitespace-pre-wrap">
                      {evt.content}
                    </p>
                  )}
                </div>
              </div>
            );
          })
        )}
      </TabsContent>
    </Tabs>
  );
}