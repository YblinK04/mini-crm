'use client';

import { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Loader2, ArrowRightCircle } from 'lucide-react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface TransferChannelPopoverProps {
  dealId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function TransferChannelPopover({ dealId, open, onOpenChange }: TransferChannelPopoverProps) {
  const queryClient = useQueryClient();
  const [channel, setChannel] = useState<string>('TELEGRAM');

  // Сброс выбора при закрытии попапа
  useEffect(() => {
    if (!open) {
      setChannel('TELEGRAM');
    }
  }, [open]);

  const mutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`/api/deals/${dealId}/transfer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ newChannel: channel }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Ошибка перевода');
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['messages', 'deal', dealId] });
      queryClient.invalidateQueries({ queryKey: ['deals'] });
      queryClient.invalidateQueries({ queryKey: ['pipeline'] });
      queryClient.invalidateQueries({ queryKey: ['inbox-pipeline-deals'] });
      
      toast.success('Канал общения изменён');
      onOpenChange(false);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <Button 
          variant="outline" 
          size="sm" 
          className="h-8 gap-1.5 text-xs font-medium border-muted-foreground/30 hover:border-primary hover:text-primary transition-colors"
          title="Перевести диалог в другой канал"
        >
          <ArrowRightCircle className="h-3.5 w-3.5" />
          Перевести
        </Button>
      </PopoverTrigger>
      
      {/* Уменьшил ширину до w-64, так как контента стало меньше */}
      <PopoverContent className="w-64 p-4" align="end">
        <div className="space-y-4">
          <div className="space-y-1">
            <h4 className="font-semibold text-sm">Сменить канал</h4>
          </div>
          
          <div className="space-y-2">
            <Select value={channel} onValueChange={setChannel}>
              <SelectTrigger className="h-9">
                <SelectValue placeholder="Выберите канал" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="TELEGRAM">Telegram</SelectItem>
                <SelectItem value="WHATSAPP">WhatsApp</SelectItem>
                <SelectItem value="PHONE">Телефон</SelectItem>
                <SelectItem value="MEETING">Встреча</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Button 
            className="w-full" 
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending}
          >
            {mutation.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : null}
            Подтвердить
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}