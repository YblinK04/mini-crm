'use client';

import React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CreateDealSchema } from '@/lib/schemas';
import { useDealMutations } from '@/store/mutations/useDealMutations';
import { useIsViewer } from '@/lib/hooks/use-is-viewer'; 
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { CustomFieldsSection } from '@/components/forms/custom-fields-section';

type FormInput = z.input<typeof CreateDealSchema>;
type FormOutput = z.output<typeof CreateDealSchema>;

function ThemeLabel({ text }: { text: string }) {
  return (
    <FormLabel className="text-[10px] font-black uppercase text-muted-foreground/50 tracking-widest block mb-1.5 select-none">
      {text}
    </FormLabel>
  );
}

interface CreateDealDialogProps {
  stageId: string;
  pipelineId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateDealDialog({
  stageId,
  pipelineId,
  open,
  onOpenChange,
}: CreateDealDialogProps) {
  const isViewer = useIsViewer();
  
  const { createDeal } = useDealMutations(pipelineId);
  const isDisabled = isViewer || createDeal.isPending;

  const form = useForm<FormInput, unknown, FormOutput>({
    resolver: zodResolver(CreateDealSchema),
    defaultValues: {
      title: '',
      description: '',
      budget: 0,
      priority: 'MEDIUM',
      pipelineId,
      stageId,
      companyId: null,
      contactIds: [],
      customFields: [],
    },
    mode: 'onChange',
  });

  const onSubmitHandler = form.handleSubmit((values) => {
    if (isViewer) return;
    
    const payload = {
      ...values,
      budget: Math.round(Number(values.budget) * 100),
    };

    createDeal.mutate(payload, {
      onSuccess: () => {
        form.reset({
          title: '',
          description: '',
          budget: 0,
          priority: 'MEDIUM',
          pipelineId,
          stageId,
          companyId: null,
          contactIds: [],
          customFields: [],
        });
        onOpenChange(false);
      },
    });
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px] max-h-[85vh] overflow-y-auto border-none shadow-2xl bg-background text-foreground rounded-2xl scrollbar-thin scrollbar-thumb-muted-foreground/20">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold tracking-tight">
            {isViewer ? 'Новая сделка (только просмотр)' : 'Новая сделка'}
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={onSubmitHandler} className="space-y-4 pt-2">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem>
                  <ThemeLabel text="Название сделки / Клиент" />
                  <FormControl>
                    <Input
                      placeholder="Напр. Опт автозапчастей или ИП Иванов"
                      {...field}
                      disabled={isDisabled} 
                      className="bg-muted/30 border-none focus-visible:ring-1 focus-visible:ring-primary rounded-xl h-10 text-sm"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="budget"
              render={({ field }) => (
                <FormItem>
                  <ThemeLabel text="Первоначальный бюджет (₽)" />
                  <FormControl>
                    <Input
                      type="number"
                      step="any"
                      min="0"
                      placeholder="0"
                      disabled={isDisabled} 
                      className="bg-muted/30 border-none focus-visible:ring-1 focus-visible:ring-primary rounded-xl h-10 text-sm font-semibold tracking-tight"
                      value={field.value === 0 || field.value === null ? '' : field.value}
                      onChange={(e) => {
                        const val = e.target.value;
                        field.onChange(val === '' ? '' : Number(val));
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="priority"
              render={({ field }) => (
                <FormItem>
                  <ThemeLabel text="Выбрать приоритет сделки" />
                  <Select
                    onValueChange={field.onChange}
                    value={field.value}
                    disabled={isDisabled} 
                  >
                    <FormControl>
                      <SelectTrigger className="bg-muted/30 border-none focus:ring-1 focus:ring-primary text-xs font-semibold rounded-xl h-10">
                        <SelectValue placeholder="Выберите приоритет" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent className="border-none shadow-xl bg-background rounded-xl">
                      <SelectItem value="LOW" className="cursor-pointer text-xs font-medium focus:bg-muted rounded-lg">
                        <div className="flex items-center gap-2 py-0.5">
                          <span className="w-2 h-2 rounded-full bg-slate-400 dark:bg-slate-500 shrink-0" />
                          <span>🟢 Низкий приоритет</span>
                        </div>
                      </SelectItem>
                      <SelectItem value="MEDIUM" className="cursor-pointer text-xs font-medium focus:bg-muted rounded-lg">
                        <div className="flex items-center gap-2 py-0.5">
                          <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                          <span>🟡 Средний приоритет</span>
                        </div>
                      </SelectItem>
                      <SelectItem value="HIGH" className="cursor-pointer text-xs font-medium focus:bg-muted rounded-lg">
                        <div className="flex items-center gap-2 py-0.5">
                          <span className="w-2 h-2 rounded-full bg-orange-500 shrink-0" />
                          <span>🟠 Высокий приоритет</span>
                        </div>
                      </SelectItem>
                      <SelectItem value="URGENT" className="cursor-pointer text-xs font-medium focus:bg-muted rounded-lg">
                        <div className="flex items-center gap-2 py-0.5">
                          <span className="w-2 h-2 rounded-full bg-red-500 shrink-0 animate-pulse" />
                          <span>🔴 Критический статус</span>
                        </div>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <ThemeLabel text="Краткое примечание" />
                  <FormControl>
                    <Textarea
                      placeholder="Укажите детали запроса..."
                      {...field}
                      value={field.value ?? ''}
                      className="resize-none h-20 bg-muted/30 border-none focus-visible:ring-1 focus-visible:ring-primary rounded-xl text-sm p-3 leading-relaxed"
                      disabled={isDisabled} 
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <CustomFieldsSection form={form} isPending={isDisabled} />

            <DialogFooter className="pt-4 gap-2 sm:gap-0 border-t border-muted/20">
              <Button
                type="button"
                variant="ghost"
                onClick={() => onOpenChange(false)}
                disabled={createDeal.isPending} 
                className="rounded-xl text-xs font-semibold"
              >
                Отмена
              </Button>
              <Button
                type="submit"
                disabled={isDisabled} 
                title={isViewer ? 'Демо-режим: создание недоступно' : undefined}
                className="min-w-[120px] rounded-xl text-xs font-semibold"
              >
                {isViewer ? 'Только просмотр' : createDeal.isPending ? 'Создание...' : 'Добавить лид'}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}