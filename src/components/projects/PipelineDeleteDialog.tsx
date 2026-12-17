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

interface PipelineDeleteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pipelineId: string;
  pipelineName: string;
  onDelete: (id: string) => void;
  isPending: boolean;
}

export function PipelineDeleteDialog({
  open,
  onOpenChange,
  pipelineId,
  pipelineName,
  onDelete,
  isPending,
}: PipelineDeleteDialogProps) {
  const handleConfirm = () => {
    onDelete(pipelineId);
  };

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
                Удалить воронку?
              </AlertDialogTitle>
              <AlertDialogDescription className="mt-1 text-sm">
                Воронка{' '}
                <span className="font-semibold text-foreground">
                  «{pipelineName}»
                </span>{' '}
                будет удалена навсегда вместе со всеми этапами и сделками.
              </AlertDialogDescription>
            </div>
          </div>
        </AlertDialogHeader>

        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Отмена</AlertDialogCancel>
          <AlertDialogAction asChild>
            <Button
              variant="destructive"
              onClick={handleConfirm}
              disabled={isPending}
              className="gap-2"
            >
              <Trash2 className="h-4 w-4" />
              {isPending ? 'Удаление...' : 'Удалить воронку'}
            </Button>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}