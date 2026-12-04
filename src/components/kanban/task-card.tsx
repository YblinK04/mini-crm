'use client';

import { type MouseEvent, useState, useCallback } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { cn } from '@/lib/utils';
import { type Deal } from '@/store/forms/useEditDealForm';
import { EditDealDialog } from './edit-deal-dialog';
import { DealActivityDialog } from './DealActivityDialog'; 
import { useDealStore } from '@/store/useDealStore';
import { Wallet, Building2, ExternalLink, ArrowRightLeft, Clock, History } from 'lucide-react'; 
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';

type DealWithRelations = Deal & { company?: { name: string } | null };

interface TaskCardProps {
  deal: DealWithRelations;
  index: number;
  isStuck?: boolean;
}

export const CRM_PRIORITY_CONFIG: Record<string, { border: string; dot: string; text: string; label: string }> = {
  URGENT: { border: 'border-l-[4px] border-l-red-500 hover:border-r-red-500/10', dot: 'bg-red-500 shadow-sm shadow-red-500/40', text: 'text-red-500 dark:text-red-400 bg-red-500/10', label: 'Критично' },
  HIGH: { border: 'border-l-[4px] border-l-orange-500 hover:border-r-orange-500/10', dot: 'bg-orange-500 shadow-sm shadow-orange-500/40', text: 'text-orange-500 dark:text-orange-400 bg-orange-500/10', label: 'Высокий' },
  MEDIUM: { border: 'border-l-[4px] border-l-amber-500 hover:border-r-amber-500/10', dot: 'bg-amber-500 shadow-sm shadow-amber-500/40', text: 'text-amber-500 dark:text-amber-400 bg-amber-500/10', label: 'Средний' },
  LOW: { border: 'border-l-[4px] border-l-emerald-500 dark:border-l-emerald-600', dot: 'bg-emerald-500 dark:bg-emerald-600 shadow-sm shadow-emerald-500/20', text: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10', label: 'Низкий' },
};

export function TaskCard({ deal, index, isStuck }: TaskCardProps) {
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false); // <-- 2. ДОБАВЛЕНО СОСТОЯНИЕ
  const stages = useDealStore((state) => state.stages);
  const moveDealOptimistic = useDealStore((state) => state.moveDealOptimistic);
  const rollbackOptimisticAction = useDealStore((state) => state.rollbackOptimisticAction);

  const {
    setNodeRef,
    attributes,
    listeners,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: deal.id,
    data: { type: 'Deal', dealId: deal.id, stageId: deal.stageId, index },
  });

  const style = { transform: CSS.Transform.toString(transform), transition };
  const displayBudget = (deal.budget || 0) / 100;
  const currentPriority = CRM_PRIORITY_CONFIG[deal.priority] || CRM_PRIORITY_CONFIG.MEDIUM;
  const companyName = deal.company?.name;
  const availableStages = stages.filter((s) => s.id !== deal.stageId);

  const handleCardClick = (e: MouseEvent<HTMLDivElement>) => {
    if (isDragging) return;
    e.stopPropagation();
    setIsEditOpen(true);
  };

  const handleMoveDeal = useCallback(
    async (targetStageId: string) => {
      const currentStage = stages.find((s) =>
        s.deals.some((d) => d.id === deal.id),
      );

      if (!currentStage) {
        console.error('[MOVE_DEAL] Сделка не найдена в сторе');
        return;
      }

      moveDealOptimistic({
        dealId: deal.id,
        fromStageId: currentStage.id,
        toStageId: targetStageId,
        newOrder: 0,
      });

      try {
        const res = await fetch(`/api/deals/${deal.id}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ stageId: targetStageId, order: 0 }),
        });

        if (!res.ok) {
          const errData = await res.json().catch(() => ({}));
          console.error('[MOVE_DEAL_ERROR]', res.status, errData);
          rollbackOptimisticAction();
        }
      } catch (error) {
        console.error('[MOVE_DEAL_FETCH_ERROR]', error);
        rollbackOptimisticAction();
      }
    },
    [deal.id, stages, moveDealOptimistic, rollbackOptimisticAction],
  );

  return (
    <>
      <div
        ref={setNodeRef}
        style={style}
        {...attributes}
        {...listeners}
        onClick={handleCardClick}
        className={cn(
          'group relative flex flex-col p-4 bg-background border border-muted-foreground/15 rounded-xl shadow-sm hover:shadow-md transition-all duration-200 cursor-grab active:cursor-grabbing select-none', // <-- 3. ДОБАВЛЕНЫ 'group' и 'relative'
          currentPriority.border,
          isDragging && 'opacity-30 border-dashed border-primary/50 shadow-none scale-95',
          !isDragging && isStuck && 'border-destructive/60 ring-1 ring-destructive/30 shadow-sm shadow-destructive/10',
        )}
      >
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); setHistoryOpen(true); }}
          onPointerDown={(e) => e.stopPropagation()} // Предотвращает начало перетаскивания при клике
          className="absolute top-3 right-10 z-10 opacity-0 group-hover:opacity-100 transition-opacity p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground"
          aria-label="История сделки"
          title="История изменений"
        >
          <History className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        {availableStages.length > 0 && (
          <div className="absolute top-3 right-3 z-10">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 rounded-md bg-muted/80 backdrop-blur-sm md:opacity-0 md:group-hover:opacity-100 transition-opacity"
                  onClick={(e) => e.stopPropagation()}
                  aria-label="Переместить сделку"
                >
                  <ArrowRightLeft className="w-3 h-3 text-muted-foreground" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuLabel className="text-[10px] text-muted-foreground uppercase tracking-wider">
                  Переместить в...
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {availableStages.map((stage) => (
                  <DropdownMenuItem
                    key={stage.id}
                    className="text-xs cursor-pointer focus:bg-muted"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleMoveDeal(stage.id);
                    }}
                  >
                    <span className="w-2 h-2 rounded-full mr-2 shrink-0" style={{ backgroundColor: stage.color }} />
                    {stage.name}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}

        <div className="flex items-start justify-between gap-2 mb-1 pr-14">
          <h4 className="text-xs font-bold text-foreground leading-snug tracking-tight group-hover:text-primary transition-colors truncate max-w-[180px]">
            {deal.title}
          </h4>
        </div>

        {companyName ? (
          <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground mb-3 truncate">
            <Building2 className="w-3.5 h-3.5 opacity-60 shrink-0" />
            <span className="truncate font-medium">{companyName}</span>
          </div>
        ) : (
          <div className="h-4 mb-3 invisible" />
        )}

        <div className="flex items-center justify-between mt-auto pt-2 border-t border-muted/50">
          <div className="flex items-center gap-1 text-xs font-extrabold text-foreground tracking-tight">
            <Wallet className="w-3.5 h-3.5 text-emerald-500 opacity-80 shrink-0" />
            <span>{displayBudget.toLocaleString('ru-RU')} ₽</span>
          </div>
          <div className={cn('flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wider transition-colors', currentPriority.text)}>
            <span className={cn('w-1.5 h-1.5 rounded-full shrink-0 animate-pulse', currentPriority.dot)} />
            <span>{currentPriority.label}</span>
          </div>
        </div>

        {isStuck && !isDragging && (
          <div className="absolute top-3 left-3 flex items-center gap-1 bg-destructive/10 text-destructive px-1.5 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wider border border-destructive/20">
            <Clock className="w-2.5 h-2.5" />
            <span>Зависла</span>
          </div>
        )}
      </div>

      <EditDealDialog deal={deal} open={isEditOpen} onOpenChange={setIsEditOpen} />

      <DealActivityDialog
        dealId={deal.id}
        dealTitle={deal.title}
        open={historyOpen}
        onOpenChange={setHistoryOpen}
      />
    </>
  );
}