'use client';

import { Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';

interface InlineEditBubbleProps {
  text: string;
  isOut: boolean;
  isPending: boolean;
  onChangeText: (text: string) => void;
  onSave: () => void;
  onCancel: () => void;
}

export function InlineEditBubble({
  text,
  isOut,
  isPending,
  onChangeText,
  onSave,
  onCancel,
}: InlineEditBubbleProps) {
  return (
    <div className={cn('flex w-full mb-2', isOut ? 'justify-end' : 'justify-start')}>
      <div className={cn('flex flex-col max-w-[85%] gap-1', isOut ? 'items-end' : 'items-start')}>
        <div className="flex items-end gap-2 w-full bg-background border border-primary/50 rounded-2xl p-2 shadow-sm">
          <Textarea
            value={text}
            onChange={(e) => onChangeText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                onSave();
              }
              if (e.key === 'Escape') onCancel();
            }}
            className="min-h-[40px] max-h-[120px] resize-none text-xs border-0 focus-visible:ring-0 p-0 bg-transparent"
            autoFocus
          />
          <div className="flex flex-col gap-1 shrink-0">
            <Button 
              size="icon" variant="ghost" 
              className="h-6 w-6 text-green-600 hover:text-green-700 hover:bg-green-100 dark:hover:bg-green-900/30" 
              onClick={onSave} disabled={isPending || !text.trim()} title="Сохранить (Enter)"
            >
              <Check className="h-4 w-4" />
            </Button>
            <Button 
              size="icon" variant="ghost" 
              className="h-6 w-6 text-red-600 hover:text-red-700 hover:bg-red-100 dark:hover:bg-red-900/30" 
              onClick={onCancel} disabled={isPending} title="Отмена (Esc)"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
        <span className="text-[10px] text-muted-foreground px-1">Редактирование...</span>
      </div>
    </div>
  );
}