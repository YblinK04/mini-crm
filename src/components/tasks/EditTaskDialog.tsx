'use client';

import { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useIsViewer } from '@/lib/hooks/use-is-viewer'; // ✅ 1. Добавлен импорт
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { format } from 'date-fns';
import { Loader2 } from 'lucide-react';
import type { TaskJSON } from './api';

type EditTaskDialogProps = {
  task: TaskJSON | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

export function EditTaskDialog({ task, open, onOpenChange }: EditTaskDialogProps) {
  const isViewer = useIsViewer();
  
  const queryClient = useQueryClient();
  const [title, setTitle] = useState('');
  const [dateStr, setDateStr] = useState('');
  const [timeStr, setTimeStr] = useState('');

  useEffect(() => {
    if (task && open) {
      setTitle(task.title);
      const d = new Date(task.dueAt);
      setDateStr(format(d, 'yyyy-MM-dd'));
      setTimeStr(format(d, 'HH:mm'));
    }
  }, [task, open]);

  const updateMutation = useMutation({
    mutationFn: async () => {
      if (!task) return;
      
      const dueAt = new Date(`${dateStr}T${timeStr}:00`);
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, dueAt: dueAt.toISOString() }),
      });
      if (!res.ok) throw new Error('Ошибка обновления');
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      toast.success('Задача обновлена');
      onOpenChange(false);
    },
    onError: () => toast.error('Ошибка обновления'),
  });

  const handleSave = () => {
    if (!title.trim()) return;
    
    if (isViewer) return;
    
    updateMutation.mutate();
  };

  const isDisabled = isViewer || updateMutation.isPending;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle>
            {isViewer ? 'Редактировать задачу (только просмотр)' : 'Редактировать задачу'}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label>Название</Label>
            <Input 
              value={title} 
              onChange={(e) => setTitle(e.target.value)} 
              placeholder="Введите название задачи"
              disabled={isDisabled} 
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Дата</Label>
              <Input 
                type="date" 
                value={dateStr} 
                onChange={(e) => setDateStr(e.target.value)}
                disabled={isDisabled} 
              />
            </div>
            <div className="space-y-2">
              <Label>Время</Label>
              <Input 
                type="time" 
                value={timeStr} 
                onChange={(e) => setTimeStr(e.target.value)}
              />
            </div>
          </div>
        </div>
        <DialogFooter className="flex gap-2 sm:gap-0">
          <Button 
            variant="outline" 
            onClick={() => onOpenChange(false)}
            disabled={updateMutation.isPending} 
          >
            Отмена
          </Button>
          <Button 
            onClick={handleSave} 
            disabled={!title.trim() || isDisabled} 
            title={isViewer ? 'Демо-режим: редактирование недоступно' : undefined}
          >
            {updateMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Сохранение...
              </>
            ) : isViewer ? (
              'Только просмотр'
            ) : (
              'Сохранить'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}