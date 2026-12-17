'use client';

import { Globe, MessageCircle, MoreVertical, Pencil, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { MessageJSON } from './api';
import { AttachmentPreview } from '@/components/chat/shared/AttachmentPreview';

const LOCALE = 'ru-RU';

function formatTime(createdAt: string): string {
  const d = new Date(createdAt);
  if (Number.isNaN(d.getTime())) return '';

  const now = new Date();
  const isToday =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();

  const time = d.toLocaleTimeString(LOCALE, {
    hour: '2-digit',
    minute: '2-digit',
  });

  if (isToday) return time;

  return (
    d.toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' }) +
    ', ' +
    time
  );
}

interface MessageBubbleProps {
  message: MessageJSON;
  onEdit?: (msg: MessageJSON) => void;
  onDelete?: (msg: MessageJSON) => void;
}

export function MessageBubble({ message, onEdit, onDelete }: MessageBubbleProps) {
  const raw = message.rawPayload ?? {};

  if (raw.systemType === 'channel_transfer' && message.content) {
    return (
      <div className="flex items-center justify-center gap-2 py-2 px-4 w-full">
        <span className="h-px flex-1 bg-muted-foreground/15" />
        <p className="text-[10px] text-muted-foreground/60 text-center leading-tight max-w-[80%] whitespace-normal">
          {message.content}
        </p>
        <span className="h-px flex-1 bg-muted-foreground/15" />
      </div>
    );
  }

  const isOut = message.direction === 'OUT';
  const isTemp = message.id.startsWith('temp-');
  const isWeb = message.channel === 'WEB';
  const isDeleted = Boolean(message.deletedAt);

  const hasAttachment =
    message.attachments &&
    typeof message.attachments === 'object' &&
    'url' in message.attachments;
  const showText = message.content && message.content !== '📎 Вложение';

  if (isDeleted) {
    return (
      <div className={cn('group flex w-full mb-2', isOut ? 'justify-end' : 'justify-start')}>
        <div
          className={cn(
            'relative px-4 py-2.5 rounded-2xl max-w-[85%] text-xs shadow-none border border-dashed border-muted-foreground/20 bg-muted/30 text-muted-foreground italic',
            isOut ? 'rounded-br-sm' : 'rounded-bl-sm'
          )}
        >
          <span>Сообщение удалено</span>
          <div className="flex items-center justify-end gap-1 text-[10px] tabular-nums mt-1 text-muted-foreground/60">
            {formatTime(message.createdAt)}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'group flex flex-col max-w-[85%] gap-1 relative',
        isOut ? 'items-end ml-auto' : 'items-start',
      )}
    >
      {hasAttachment && (
        <div className="w-full">
          <AttachmentPreview
            url={message.attachments!.url}
            name={message.attachments!.name}
            type={message.attachments!.type}
            size={message.attachments!.size}
          />
        </div>
      )}

      <div className={cn('flex items-start gap-1 w-full', isOut ? 'flex-row-reverse' : 'flex-row')}>
        {(onEdit || onDelete) && (
          <div
            className="opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity flex items-center pt-1 shrink-0"
          >
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 rounded-full"
                  onClick={(e) => e.stopPropagation()}
                >
                  <MoreVertical className="h-3.5 w-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align={isOut ? 'end' : 'start'} className="w-36">
                {isOut && onEdit && (
                  <DropdownMenuItem onClick={() => onEdit(message)}>
                    <Pencil className="h-3.5 w-3.5 mr-2" /> Редактировать
                  </DropdownMenuItem>
                )}
                {onDelete && (
                  <DropdownMenuItem
                    onClick={() => onDelete(message)}
                    className="text-destructive focus:text-destructive focus:bg-destructive/10"
                  >
                    <Trash2 className="h-3.5 w-3.5 mr-2" /> Удалить
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}

        {showText && (
          <div
            className={cn(
              'px-3 py-2 rounded-2xl text-xs leading-relaxed whitespace-pre-wrap break-words relative',
              isOut
                ? 'bg-primary text-primary-foreground rounded-br-sm'
                : 'bg-background border border-muted-foreground/15 rounded-bl-sm',
              isTemp && 'opacity-60',
            )}
          >
            {message.content}
          </div>
        )}
      </div>

      <span className="text-[10px] text-muted-foreground/60 px-1 tabular-nums flex items-center gap-1">
        {isWeb ? (
          <Globe className="h-2.5 w-2.5 opacity-60" aria-label="Веб-чат" />
        ) : (
          <MessageCircle
            className="h-2.5 w-2.5 opacity-60"
            aria-label={message.channel === 'TELEGRAM' ? 'Telegram' : 'MAX'}
          />
        )}
        {message.editedAt && <span className="italic mr-0.5">изм. </span>}
        {formatTime(message.createdAt)}
      </span>
    </div>
  );
}