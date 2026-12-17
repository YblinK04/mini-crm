'use client';

import { useState } from 'react';
import { useIsViewer } from '@/lib/hooks/use-is-viewer'; 
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Plus, Loader2, CalendarIcon } from 'lucide-react';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';

type TaskQuikFormProps = {
  defaultDate?: Date;
  isPending?: boolean;
  onSubmit: (title: string, dueAt: Date) => Promise<void> | void;
};

export function TaskQuikForm({
  defaultDate = new Date(),
  isPending = false,
  onSubmit,
}: TaskQuikFormProps) {
  const isViewer = useIsViewer();
  
  const isDisabled = isViewer || isPending;
  
  const [title, setTitle] = useState('');
  const [date, setDate] = useState<Date>(defaultDate);
  const [time, setTime] = useState('18:00');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    
    if (isViewer) return;

    const [hours, minutes] = time.split(':').map(Number);
    const dueAt = new Date(date);
    dueAt.setHours(hours, minutes, 0, 0);

    await onSubmit(title, dueAt);
    
    setTitle(''); 
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex items-center gap-2 bg-muted/30 p-2 rounded-xl border border-muted-foreground/10"
    >
      <Input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder={isViewer ? 'Демо-режим: создание задач недоступно' : 'Что нужно сделать?'}
        disabled={isDisabled} 
        className="flex-1 border-none bg-transparent focus-visible:ring-0 shadow-none text-sm h-9"
      />

      <div className="flex items-center bg-background border border-muted-foreground/20 rounded-md h-9 shrink-0">
        <Popover>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-full px-3 text-xs gap-1.5 hover:bg-muted font-normal rounded-r-none"
              disabled={isDisabled} 
              title={isViewer ? 'Демо-режим: изменение даты недоступно' : undefined}
            >
              <CalendarIcon className="h-3.5 w-3.5 text-muted-foreground" />
              {format(date, 'dd.MM.yyyy')}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="end">
            <Calendar
              mode="single"
              selected={date}
              onSelect={(d) => {
                if (!isViewer && d) setDate(d);
              }}
              disabled={isViewer} 
              locale={ru}
            />
          </PopoverContent>
        </Popover>

        <div className="w-px h-4 bg-muted-foreground/20" />

        <input
          type="time"
          value={time}
          onChange={(e) => setTime(e.target.value)}
          disabled={isDisabled} 
          className="w-[110px] h-full bg-transparent text-xs text-foreground focus:outline-none focus:ring-0 px-3 disabled:cursor-not-allowed disabled:opacity-50"
        />
      </div>

      <Button
        type="submit"
        size="icon"
        className="h-9 w-9 rounded-md shrink-0"
        disabled={!title.trim() || isDisabled} 
        title={isViewer ? 'Демо-режим: создание задач недоступно' : undefined}
      >
        {isPending ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Plus className="h-4 w-4" />
        )}
      </Button>
    </form>
  );
}