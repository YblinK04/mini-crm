'use client';

import { useQuery } from '@tanstack/react-query';
import {
  Loader2, MessageSquare, PlusCircle, Pencil, Wallet, Flag, FileText,
  ArrowRightLeft, MessagesSquare, ListTodo, CheckCircle2, Trash2, Archive,
} from 'lucide-react';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import { cn } from '@/lib/utils';

interface Activity {
  id: string;
  type: string;
  content: string;
  metadata: any;
  createdAt: string;
  user: { id: string; name: string | null; email: string | null; role: 'OWNER' | 'ADMIN' | 'MANAGER' } | null; // <-- user может быть null
}

const TYPE_ICON: Record<string, typeof MessageSquare> = {
  NOTE: MessageSquare,
  DEAL_CREATED: PlusCircle,
  TITLE_CHANGED: Pencil,
  BUDGET_CHANGED: Wallet,
  PRIORITY_CHANGED: Flag,
  DESCRIPTION_CHANGED: FileText,
  STAGE_CHANGED: ArrowRightLeft,
  CHANNEL_CHANGED: MessagesSquare,
  TASK_CREATED: ListTodo,
  TASK_COMPLETED: CheckCircle2,
  TASK_DELETED: Trash2,
  DEAL_ARCHIVED: Archive,
};

const TYPE_COLOR: Record<string, string> = {
  NOTE: 'bg-primary/10 text-primary',
  DEAL_CREATED: 'bg-emerald-500/10 text-emerald-600',
  STAGE_CHANGED: 'bg-blue-500/10 text-blue-600',
  BUDGET_CHANGED: 'bg-amber-500/10 text-amber-600',
  PRIORITY_CHANGED: 'bg-orange-500/10 text-orange-600',
  TASK_CREATED: 'bg-blue-500/10 text-blue-600',
  TASK_COMPLETED: 'bg-emerald-500/10 text-emerald-600',
  TASK_DELETED: 'bg-red-500/10 text-red-600',
  DEAL_ARCHIVED: 'bg-red-500/10 text-red-600',
};

function roleLabel(role: string | null | undefined): string {
  if (role === 'OWNER') return 'Владелец';
  if (role === 'ADMIN') return 'Админ';
  return 'Менеджер';
}

export function DealActivityLog({ dealId }: { dealId: string }) {
  const { data, isLoading, error } = useQuery<{ activities: Activity[] }>({
    queryKey: ['deal-activity', dealId],
    queryFn: async () => {
      const res = await fetch(`/api/deals/${dealId}/comments`); // Убедись, что путь совпадает с твоим API роутом
      if (!res.ok) throw new Error('Не удалось загрузить историю');
      return res.json();
    },
  });

  if (isLoading) {
    return (
      <div className="flex justify-center py-8">
        <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-8 text-xs text-destructive">
        Не удалось загрузить историю изменений. Попробуйте обновить страницу.
      </div>
    );
  }

  const activities = data?.activities ?? [];

  if (activities.length === 0) {
    return (
      <div className="text-center py-8 text-xs text-muted-foreground">
        Пока нет изменений
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {activities.map((a) => {
        const Icon = TYPE_ICON[a.type] ?? MessageSquare;
        const iconColor = TYPE_COLOR[a.type] ?? 'bg-muted text-muted-foreground';
        
        const userName = a.user?.name || a.user?.email || 'Система';
        const initial = userName.charAt(0).toUpperCase();

        return (
          <div key={a.id} className="flex gap-3">
            <div className="shrink-0 relative">
              <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center text-xs font-semibold">
                {initial}
              </div>
              <div className={cn('absolute -bottom-1 -right-1 h-4 w-4 rounded-full flex items-center justify-center ring-2 ring-background', iconColor)}>
                <Icon className="h-2.5 w-2.5" aria-hidden="true" />
              </div>
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-semibold truncate">{userName}</span>
                {a.user && (
                  <span className="text-[10px] uppercase tracking-wider font-bold text-muted-foreground/60 bg-muted/50 px-1.5 py-0.5 rounded">
                    {roleLabel(a.user.role)}
                  </span>
                )}
                <span className="text-[10px] text-muted-foreground/60 ml-auto tabular-nums">
                  {format(new Date(a.createdAt), 'd MMM, HH:mm', { locale: ru })}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-1 break-words whitespace-pre-wrap">
                {a.content}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}