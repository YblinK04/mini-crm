'use client';

import { useFieldArray, UseFormReturn } from 'react-hook-form';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Plus, Trash2 } from 'lucide-react';

interface CustomFieldsSectionProps {
  form: UseFormReturn<any>;
  isPending: boolean;
}

export function CustomFieldsSection({ form, isPending }: CustomFieldsSectionProps) {
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'customFields',
  });

  return (
    <div className="space-y-2 pt-2">
      <div className="flex items-center justify-between border-b pb-1">
        <span className="text-[10px] font-black uppercase text-muted-foreground tracking-widest">
          Кастомные CRM поля ({fields.length})
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => append({ key: '', value: '' })}
          disabled={isPending}
          className="h-7 text-[10px] font-bold gap-1 rounded-lg border-primary/20 text-primary hover:bg-primary/5 px-2.5 transition-all"
        >
          <Plus className="w-3 h-3" />
          <span>Добавить поле</span>
        </Button>
      </div>

      {fields.length === 0 ? (
        <div className="text-[11px] text-muted-foreground/50 italic text-center py-2 bg-muted/10 rounded-xl border border-dashed select-none">
          Нет кастомных полей. Нажмите кнопку выше для добавления.
        </div>
      ) : (
        <div className="space-y-3 max-h-[200px] overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-muted-foreground/20">
          {fields.map((item, index) => (
            <div
              key={item.id}
              className="flex items-start gap-2 animate-in fade-in slide-in-from-top-1 duration-150"
            >
              <FormField
                control={form.control}
                name={`customFields.${index}.key`}
                render={({ field }) => (
                  <FormItem className="flex-1 space-y-0">
                    <FormControl>
                      <Input
                        placeholder="Напр. Телефон, Город"
                        {...field}
                        disabled={isPending}
                        className="bg-muted/30 border-none focus-visible:ring-1 focus-visible:ring-primary rounded-xl h-9 text-xs font-medium"
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name={`customFields.${index}.value`}
                render={({ field }) => (
                  <FormItem className="flex-1 space-y-0">
                    <FormControl>
                      <Input
                        placeholder="Значение поля"
                        {...field}
                        disabled={isPending}
                        className="bg-muted/30 border-none focus-visible:ring-1 focus-visible:ring-primary rounded-xl h-9 text-xs"
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => remove(index)}
                disabled={isPending}
                className="h-9 w-9 text-muted-foreground hover:text-destructive hover:bg-destructive/5 rounded-xl shrink-0 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}