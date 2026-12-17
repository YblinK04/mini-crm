'use client';

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { AlertTriangle } from 'lucide-react';

interface StageDeleteConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  stageName: string;
  stageOutcome?: string;
  onConfirm: () => void;
  isPending?: boolean;
}

export function StageDeleteConfirmDialog({
  open,
  onOpenChange,
  stageName,
  stageOutcome,
  onConfirm,
  isPending = false,
}: StageDeleteConfirmDialogProps) {
  const handleOpenChange = (next: boolean) => {
    if (isPending) return;
    onOpenChange(next);
  };

  const isTerminal = stageOutcome && stageOutcome !== 'NONE';

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[420px] border-none shadow-2xl bg-background text-foreground rounded-2xl">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-destructive/10">
              <AlertTriangle className="h-5 w-5 text-destructive" />
            </div>
            <DialogTitle className="text-lg font-bold tracking-tight">
              Удалить этап?
            </DialogTitle>
          </div>
          <DialogDescription className="pt-2 text-sm text-muted-foreground break-words leading-relaxed">
            Этап <span className="font-semibold text-foreground">«{stageName}»</span> будет удалён.
            {isTerminal && (
              <span className="block mt-2 text-destructive font-medium">
                ⚠️ Этот этап имеет исход «{stageOutcome}» — удаление повлияет на аналитику воронки.
              </span>
            )}
            <span className="block mt-2">
              Это действие нельзя отменить.
            </span>
          </DialogDescription>
        </DialogHeader>

        <DialogFooter className="pt-4 gap-2">
          <Button
            type="button"
            variant="ghost"
            autoFocus
            onClick={() => onOpenChange(false)}
            disabled={isPending}
            className="rounded-xl text-xs font-semibold"
          >
            Отмена
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={onConfirm}
            disabled={isPending}
            className="rounded-xl text-xs font-semibold"
          >
            {isPending ? 'Удаление...' : 'Удалить'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}