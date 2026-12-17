'use client';

import { useState } from 'react';
import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import {
  Plus,
  Wallet,
  ShoppingBag,
  MoreVertical,
  Edit2,
  Trash2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { KanbanStage, KanbanDeal } from '@/store/useDealStore';
import { Button } from '@/components/ui/button';
import { CreateDealDialog } from './create-deal-dialog';
import { useStageMutations } from '@/store/mutations/useStageMutations';
import { TaskCard } from './task-card';
import { toast } from 'sonner';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { EditStageDialog } from './EditStageDialog';
import { StageDeleteConfirmDialog } from './ui/StageDeleteConfirmDialog';
import { isStuckByDate } from '@/lib/stuck-deals';

const DEFAULT_STAGE_COLOR = '#3b82f6';

interface KanbanColumnProps {
  stage: KanbanStage;
  isLastStage?: boolean;
}

export function KanbanColumn({ stage, isLastStage = false }: KanbanColumnProps) {
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditStageOpen, setIsEditStageOpen] = useState(false);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);

  const { deleteStage } = useStageMutations(stage.pipelineId);

  const { setNodeRef, isOver } = useDroppable({
    id: stage.id,
    data: { type: 'Column', stageId: stage.id },
  });

  const displayTotalBudget = (stage.totalBudget || 0) / 100;
  const dealIds = stage.deals?.map((d) => d.id) ?? [];

  const handleDeleteRequest = () => {
    if (stage.deals && stage.deals.length > 0) {
      toast.error(
        `Нельзя удалить этап «${stage.name}»: в нём находится ${stage.deals.length} ${declineDeals(stage.deals.length)}. Сначала переместите сделки.`,
      );
      return;
    }
    setIsDeleteConfirmOpen(true);
  };

  const handleDeleteConfirm = () => {
    deleteStage.mutate(stage.id, {
      onSuccess: () => setIsDeleteConfirmOpen(false),
    });
  };

  return (
    <>
      <div
        ref={setNodeRef}
        className={cn(
          'w-[85vw] sm:w-80 max-h-full flex flex-col bg-muted/20 border border-muted-foreground/10 rounded-2xl p-4 transition-all duration-200 shrink-0 select-none',
          isOver && 'bg-muted/40 border-primary/30 ring-1 ring-primary/20 shadow-lg',
        )}
      >
        <div className="flex flex-col gap-1.5 pb-3 mb-2 border-b border-dashed border-muted-foreground/20">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: stage.color || DEFAULT_STAGE_COLOR }}
              />
              <h3 className="text-sm font-bold text-foreground truncate">
                {stage.name}
              </h3>
              {stage.outcome === 'WON' && (
                <span className="text-[9px] font-medium text-emerald-700 bg-emerald-500/10 px-1.5 py-0.5 rounded">
                  успех
                </span>
              )}
              {stage.outcome === 'LOST' && (
                <span className="text-[9px] font-medium text-red-700 bg-red-500/10 px-1.5 py-0.5 rounded">
                  отказ
                </span>
              )}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <span className="text-[10px] font-bold bg-muted-foreground/10 text-muted-foreground px-2 py-0.5 rounded-full mr-1">
                {stage.deals?.length || 0}
              </span>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 text-muted-foreground hover:text-foreground rounded-md"
                    aria-label="Управление этапом"
                  >
                    <MoreVertical className="w-3.5 h-3.5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48 border-none shadow-xl">
                  <DropdownMenuItem
                    onClick={() => setIsEditStageOpen(true)}
                    className="text-xs gap-2 cursor-pointer font-medium"
                  >
                    <Edit2 className="w-3.5 h-3.5 text-primary" />
                    <span>Редактировать этап</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={handleDeleteRequest}
                    className="text-xs gap-2 cursor-pointer font-medium text-destructive focus:bg-destructive/10 focus:text-destructive"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Удалить этап</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-500/90 dark:text-emerald-400/90">
            <Wallet className="w-3.5 h-3.5 shrink-0 opacity-70" />
            <span>{displayTotalBudget.toLocaleString('ru-RU')} ₽</span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto space-y-3 pr-1 py-1 min-h-[150px] flex flex-col justify-start relative scrollbar-thin">
          {stage.deals && stage.deals.length > 0 ? (
            <SortableContext items={dealIds} strategy={verticalListSortingStrategy}>
              {stage.deals.map((deal: KanbanDeal, idx: number) => {
                const stuck = !isLastStage && isStuckByDate(deal.stageEnteredAt);
                return (
                  <TaskCard
                    key={deal.id}
                    deal={deal}
                    index={idx}
                    isStuck={stuck}
                  />
                );
              })}
            </SortableContext>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center border-2 border-dashed border-muted-foreground/10 rounded-xl p-6 text-center my-auto">
              <ShoppingBag className="w-6 h-6 text-muted-foreground/20 mb-2 shrink-0 animate-pulse" />
              <span className="text-[11px] text-muted-foreground/40 font-medium leading-tight">
                Нет сделок в работе.
                <br />
                Перетащите или добавьте.
              </span>
            </div>
          )}
        </div>

        <Button
          type="button"
          variant="ghost"
          onClick={() => setIsCreateOpen(true)}
          className="w-full mt-2 h-9 text-xs font-semibold gap-1.5 text-muted-foreground hover:text-primary hover:bg-primary/5 rounded-xl border border-transparent hover:border-primary/10 transition-all duration-200 shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Быстрый лид</span>
        </Button>
      </div>

      <CreateDealDialog
        stageId={stage.id}
        pipelineId={stage.pipelineId}
        open={isCreateOpen}
        onOpenChange={setIsCreateOpen}
      />

      <EditStageDialog
        pipelineId={stage.pipelineId}
        stageId={stage.id}
        initialName={stage.name}
        initialColor={stage.color}
        open={isEditStageOpen}
        onOpenChange={setIsEditStageOpen}
        initialAutoTaskTitle={stage.autoTaskTitle}
        initialAutoTaskDays={stage.autoTaskDays}
        initialOutcome={stage.outcome}
      />

      <StageDeleteConfirmDialog
        open={isDeleteConfirmOpen}
        onOpenChange={setIsDeleteConfirmOpen}
        stageName={stage.name}
        stageOutcome={stage.outcome}
        isPending={deleteStage.isPending}
        onConfirm={handleDeleteConfirm}
      />
    </>
  );
}

function declineDeals(count: number): string {
  const lastTwo = count % 100;
  const lastOne = count % 10;
  if (lastTwo >= 11 && lastTwo <= 19) return 'сделок';
  if (lastOne === 1) return 'сделка';
  if (lastOne >= 2 && lastOne <= 4) return 'сделки';
  return 'сделок';
}