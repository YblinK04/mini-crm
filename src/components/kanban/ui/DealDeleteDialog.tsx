'use client';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { AlertTriangle, Trash2 } from 'lucide-react';

interface DealDeleteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dealTitle: string;
  onDelete: () => void;
  isPending: boolean;
}

export function DealDeleteDialog({
  open,
  onOpenChange,
  dealTitle,
  onDelete,
  isPending,
}: DealDeleteDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent className="sm:max-w-md">
        <AlertDialogHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-destructive/10">
              <AlertTriangle className="h-5 w-5 text-destructive" />
            </div>
            <div>
              <AlertDialogTitle className="text-base">
                Удалить сделку?
              </AlertDialogTitle>
              <AlertDialogDescription className="mt-1 text-sm">
                Сделка{' '}
                <span className="font-semibold text-foreground">
                  «{dealTitle}»
                </span>{' '}
                будет безвозвратно удалена. 
              </AlertDialogDescription>
            </div>
          </div>
        </AlertDialogHeader>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Отмена</AlertDialogCancel>
          <AlertDialogAction asChild>
            <Button
              variant="destructive"
              onClick={onDelete}
              disabled={isPending}
              className="gap-2"
            >
              <Trash2 className="h-4 w-4" />
              {isPending ? 'Удаление...' : 'Удалить сделку'}
            </Button>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}