'use client';

import { useEffect, useRef, useState, useCallback, type KeyboardEvent } from 'react';
import { Send, Loader2, Paperclip, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

type Size = 'sm' | 'md';

export interface PendingAttachment {
  url: string;
  name: string;
  type: 'image' | 'document';
  size: number;
}

interface ChatComposerProps {
  onSend: (text: string, attachment?: PendingAttachment | null) => Promise<unknown>;
  isPending?: boolean;
  placeholder?: string;
  ariaLabel?: string;
  size?: Size;
  className?: string;
  allowAttachments?: boolean;
}

const SIZE_CLASSES: Record<Size, { textarea: string; button: string; icon: string }> = {
  sm: {
    textarea: 'min-h-[40px] text-xs',
    button: 'h-10 w-10',
    icon: 'h-4 w-4',
  },
  md: {
    textarea: 'min-h-[44px] text-sm',
    button: 'h-[44px] w-[44px]',
    icon: 'h-4 w-4',
  },
};

const MAX_FILE_SIZE = 10 * 1024 * 1024; 

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

export function ChatComposer({
  onSend,
  isPending = false,
  placeholder = 'Написать сообщение...',
  ariaLabel = 'Отправить сообщение',
  size = 'md',
  className,
  allowAttachments = true,
}: ChatComposerProps) {
  const [text, setText] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [attachment, setAttachment] = useState<PendingAttachment | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [text]);

  const handleFileSelect = useCallback(async (file: File) => {
    if (file.size > MAX_FILE_SIZE) {
      toast.error('Файл слишком большой (максимум 10 МБ)');
      return;
    }

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/messages/upload', {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Ошибка загрузки');
      }

      const data = await res.json();
      setAttachment({
        url: data.url,
        name: data.name,
        type: data.type,
        size: data.size,
      });
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : 'Не удалось загрузить файл';
      toast.error(msg);
    } finally {
      setIsUploading(false);
    }
  }, []);

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void handleFileSelect(file);
      e.target.value = '';
    }
  };

  const handleSubmit = async () => {
    const trimmed = text.trim();
    if (!trimmed && !attachment) return;

    const currentAttachment = attachment;
    setText('');
    setAttachment(null);

    try {
      await onSend(trimmed || '📎 Вложение', currentAttachment);
    } catch {
      toast.error('Не удалось отправить сообщение');
      setText((prev) => (prev.length > 0 ? prev : trimmed));
      setAttachment(currentAttachment);
    }
  };

  const handleKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void handleSubmit();
    }
  };

  const cls = SIZE_CLASSES[size];
  const canSend = (text.trim().length > 0 || attachment) && !isPending && !isUploading;

  return (
    <div className={cn('space-y-2', className)}>
      {attachment && (
        <div className="flex items-center gap-2 rounded-xl border border-border/50 bg-muted/30 p-2">
          {attachment.type === 'image' ? (
            <img
              src={attachment.url}
              alt={attachment.name}
              className="h-12 w-12 shrink-0 rounded-lg object-cover"
            />
          ) : (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary text-[10px] font-bold uppercase">
              {attachment.name.split('.').pop()?.slice(0, 4) || 'FILE'}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium">{attachment.name}</p>
            <p className="text-[10px] text-muted-foreground">
              {formatFileSize(attachment.size)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAttachment(null)}
            disabled={isPending}
            className="h-6 w-6 shrink-0 rounded-full hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors flex items-center justify-center"
            aria-label="Удалить вложение"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="flex items-end gap-2">
        {allowAttachments && (
          <>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf,.doc,.docx,.xls,.xlsx,.txt"
              onChange={onFileChange}
              className="hidden"
              disabled={isPending || isUploading}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => fileInputRef.current?.click()}
              disabled={isPending || isUploading}
              className={cn(
                'shrink-0 rounded-xl text-muted-foreground hover:text-foreground',
                cls.button,
              )}
              aria-label="Прикрепить файл"
              title="Прикрепить файл"
            >
              {isUploading ? (
                <Loader2 className={cn('animate-spin', cls.icon)} aria-hidden="true" />
              ) : (
                <Paperclip className={cls.icon} aria-hidden="true" />
              )}
            </Button>
          </>
        )}

        <Textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKey}
          placeholder={placeholder}
          aria-label="Текст сообщения"
          rows={1}
          className={cn(
            'max-h-[120px] flex-1 resize-none rounded-xl',
            cls.textarea,
          )}
        />
        <Button
          type="button"
          size="icon"
          onClick={() => void handleSubmit()}
          disabled={!canSend}
          className={cn('shrink-0 rounded-xl', cls.button)}
          aria-label={ariaLabel}
        >
          {isPending ? (
            <Loader2 className={cn('animate-spin', cls.icon)} aria-hidden="true" />
          ) : (
            <Send className={cls.icon} aria-hidden="true" />
          )}
        </Button>
      </div>
    </div>
  );
}