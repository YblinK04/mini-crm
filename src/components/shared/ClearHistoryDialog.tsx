'use client';

import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { AlertCircle, Archive, Trash2, Loader2 } from 'lucide-react';

interface ClearHistoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (mode: 'archive' | 'delete') => Promise<void>;
}

export function ClearHistoryDialog({ open, onOpenChange, onConfirm }: ClearHistoryDialogProps) {
  const [isPending, setIsPending] = useState(false);

  const handleAction = async (mode: 'archive' | 'delete') => {
    setIsPending(true);
    try {
      await onConfirm(mode);
      onOpenChange(false);
    } finally {
      setIsPending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <AlertCircle className="h-5 w-5" />
            Очистка истории
          </DialogTitle>
          <DialogDescription className="pt-2 text-sm text-muted-foreground">
            Выберите, как поступить с историей. 
            <br/><br/>
            <strong>Архивировать:</strong> записи исчезнут с экрана, но останутся в базе (и в экспорте).<br/>
            <strong>Удалить:</strong> записи будут стёрты безвозвратно.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="flex flex-col sm:flex-row gap-2 mt-4">
          <Button
            variant="outline"
            className="flex-1 gap-2"
            onClick={() => handleAction('archive')}
            disabled={isPending}
          >
            {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Archive className="h-4 w-4" />}
            В архив
          </Button>
          <Button
            variant="destructive"
            className="flex-1 gap-2"
            onClick={() => handleAction('delete')}
            disabled={isPending}
          >
            {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
            Удалить навсегда
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}