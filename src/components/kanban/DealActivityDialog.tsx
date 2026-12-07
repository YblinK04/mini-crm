'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query'; 
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { DealActivityLog } from './DealActivityLog';
import { ClearHistoryDialog } from '@/components/shared/ClearHistoryDialog'; 
import { Download, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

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
  onOpenChange 
}: DealActivityDialogProps) {
  const [clearOpen, setClearOpen] = useState(false);
  const queryClient = useQueryClient(); 

  const handleClear = async (mode: 'archive' | 'delete') => {
    try {
      const res = await fetch(`/api/deals/${dealId}/comments?mode=${mode}`, { 
        method: 'DELETE' 
      });
      
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({}));
        throw new Error(errorData.error || 'Ошибка очистки');
      }
      
      toast.success(mode === 'archive' ? 'История архивирована' : 'История удалена');
      
      queryClient.invalidateQueries({ queryKey: ['deal-activity', dealId] });
      
    } catch (error) {
      console.error('[CLEAR_HISTORY_ERROR]', error);
      toast.error(error instanceof Error ? error.message : 'Не удалось очистить историю');
      
      throw error; 
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[540px] max-h-[80vh] flex flex-col p-0 gap-0">
          <DialogHeader className="px-6 pt-6 pb-4 border-b shrink-0 flex flex-row items-center justify-between">
            <div>
              <DialogTitle className="text-lg font-bold tracking-tight">
                История сделки
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground truncate">
                {dealTitle}
              </DialogDescription>
            </div>
            
            <div className="flex items-center gap-1">
             
              <Button asChild variant="ghost" size="icon" title="Экспорт в CSV">
                <a href={`/api/deals/${dealId}/comments/export`} download>
                  <Download className="h-4 w-4" />
                </a>
              </Button>
              
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={() => setClearOpen(true)} 
                title="Очистить историю"
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            </div>
          </DialogHeader>
          
          <div className="flex-1 overflow-y-auto px-6 py-4 scrollbar-thin">
            {open && <DealActivityLog dealId={dealId} />}
          </div>
        </DialogContent>
      </Dialog>

      <ClearHistoryDialog 
        open={clearOpen} 
        onOpenChange={setClearOpen} 
        onConfirm={handleClear} 
      />
    </>
  );
}