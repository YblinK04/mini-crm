'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { MessageSquareQuote, Plus, Loader2, AlertCircle } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import { toast } from 'sonner';

interface QuickReply {
  id: string;
  title: string;
  text: string;
}

export function QuickReplies({ onSelect }: { onSelect: (text: string) => void }) {
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  
  const [title, setTitle] = useState('');
  const [text, setText] = useState('');

  const { 
    data: replies = [], 
    isLoading, 
    isError, 
    error 
  } = useQuery<QuickReply[]>({
    queryKey: ['quick-replies'],
    queryFn: async () => {
      const res = await fetch('/api/quick-replies');
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Ошибка сервера: ${res.status}`);
      }
      const data = await res.json();
      if (!Array.isArray(data)) {
        throw new Error('Неверный формат данных от сервера');
      }
      return data;
    },
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch('/api/quick-replies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, text }),
      });
      
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Ошибка сохранения: ${res.status}`);
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quick-replies'] });
      toast.success('Шаблон добавлен');
      setIsDialogOpen(false);
      setTitle('');
      setText('');
      setIsOpen(false);
    },
    onError: (err: Error) => {
      console.error('Ошибка создания шаблона:', err); // <-- Теперь ты увидишь причину в консоли
      toast.error(err.message || 'Ошибка при создании шаблона');
    },
  });

  const handleSelect = (replyText: string) => {
    onSelect(replyText);
    setIsOpen(false);
  };

  return (
    <>
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <Button variant="ghost" size="icon" title="Шаблоны ответов" type="button">
            <MessageSquareQuote className="h-4 w-4 text-muted-foreground" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-80 p-0 flex flex-col">
          <div className="p-3 border-b border-muted/20 flex items-center justify-between">
            <span className="text-sm font-semibold">Шаблоны</span>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs gap-1 text-primary"
              onClick={() => setIsDialogOpen(true)}
            >
              <Plus className="h-3 w-3" /> Добавить
            </Button>
          </div>
          
          <ScrollArea className="h-[250px]">
            {isError ? (
              <div className="p-4 text-center text-xs text-destructive flex flex-col items-center gap-2">
                <AlertCircle className="h-4 w-4" />
                <span>{error?.message || 'Не удалось загрузить шаблоны'}</span>
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="h-6 text-[10px]"
                  onClick={() => queryClient.invalidateQueries({ queryKey: ['quick-replies'] })}
                >
                  Повторить
                </Button>
              </div>
            ) : isLoading ? (
              <div className="p-4 text-center text-xs text-muted-foreground">Загрузка...</div>
            ) : !Array.isArray(replies) || replies.length === 0 ? (
              <div className="p-4 text-center text-xs text-muted-foreground">
                Нет шаблонов. Нажмите «Добавить», чтобы создать первый.
              </div>
            ) : (
              <div className="p-1">
                {replies.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => handleSelect(r.text)}
                    className="w-full text-left p-2 hover:bg-muted rounded-md text-sm transition-colors"
                  >
                    <p className="font-semibold text-xs mb-0.5">{r.title}</p>
                    <p className="text-muted-foreground text-[11px] line-clamp-2">{r.text}</p>
                  </button>
                ))}
              </div>
            )}
          </ScrollArea>
        </PopoverContent>
      </Popover>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>Новый шаблон</DialogTitle>
            <DialogDescription>
              Создайте быстрый ответ для частых вопросов.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Название шаблона (для себя)</Label>
              <Input
                placeholder="Например: Приветствие"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Текст сообщения</Label>
              <Textarea
                placeholder="Здравствуйте! Чем могу помочь?"
                value={text}
                onChange={(e) => setText(e.target.value)}
                className="min-h-[100px] resize-none"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setIsDialogOpen(false)}>
              Отмена
            </Button>
            <Button
              onClick={() => createMutation.mutate()}
              disabled={!title.trim() || !text.trim() || createMutation.isPending}
            >
              {createMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : null}
              Создать
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}