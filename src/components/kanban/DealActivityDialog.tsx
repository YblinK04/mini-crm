'use client';

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { DealActivityLog } from './DealActivityLog';

interface DealActivityDialogProps {
  dealId: string;
  dealTitle: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function DealActivityDialog({
  dealId,
  dealTitle,
  open,
  onOpenChange,
}: DealActivityDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[540px] max-h-[80vh] flex flex-col p-0 gap-0">
        <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0">
          <DialogTitle className="text-lg font-bold tracking-tight">
            История сделки
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground truncate">
            {dealTitle}
          </DialogDescription>
        </DialogHeader>
        <div className="flex-1 overflow-y-auto px-6 py-4 scrollbar-thin">
          {open && <DealActivityLog dealId={dealId} />}
        </div>
      </DialogContent>
    </Dialog>
  );
}