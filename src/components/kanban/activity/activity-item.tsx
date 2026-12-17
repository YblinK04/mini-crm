'use client';

import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import { cn } from '@/lib/utils';

type Role = 'OWNER' | 'ADMIN' | 'MANAGER';

interface ActivityItemProps {
  id: string;
  userName: string;
  userRole: Role | null;
  createdAt: string;
  icon: React.ElementType;
  iconColor: string;
  title?: string;
  children: React.ReactNode;
  isDealDeleted?: boolean; 
}

function roleLabel(role: Role | null | undefined): string {
  if (role === 'OWNER') return 'Владелец';
  if (role === 'ADMIN') return 'Админ';
  return 'Менеджер';
}

export function ActivityItem({
  id,
  userName,
  userRole,
  createdAt,
  icon: Icon,
  iconColor,
  title,
  children,
  isDealDeleted = false,
}: ActivityItemProps) {
  const initial = userName.charAt(0).toUpperCase();

  return (
    <div key={id} className="flex gap-3">
      <div className="shrink-0 relative">
        <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center text-xs font-semibold">
          {initial}
        </div>
        <div
          className={cn(
            'absolute -bottom-1 -right-1 h-4 w-4 rounded-full flex items-center justify-center ring-2 ring-background',
            iconColor,
          )}
        >
          <Icon className="h-2.5 w-2.5" aria-hidden="true" />
        </div>
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-semibold truncate">{userName}</span>
          {userRole && (
            <span className="text-[10px] uppercase tracking-wider font-bold text-muted-foreground/60 bg-muted/50 px-1.5 py-0.5 rounded">
              {roleLabel(userRole)}
            </span>
          )}
          <span className="text-[10px] text-muted-foreground/60 ml-auto tabular-nums">
            {format(new Date(createdAt), 'd MMM, HH:mm', { locale: ru })}
          </span>
        </div>

        {title && (
          <p
            className={cn(
              'text-[11px] font-medium mt-0.5 truncate',
              isDealDeleted
                ? 'text-muted-foreground/70 italic'
                : 'text-foreground/70',
            )}
            title={isDealDeleted ? 'Сделка была удалена' : title}
          >
            {title}
            {isDealDeleted && (
              <span className="ml-1.5 text-[10px] text-muted-foreground/50">
                (удалена)
              </span>
            )}
          </p>
        )}

        <p className="text-xs text-muted-foreground mt-0.5 break-words whitespace-pre-wrap">
          {children}
        </p>
      </div>
    </div>
  );
}