'use client';

import React, { useState, useEffect } from 'react';
import { Control, FieldPath } from 'react-hook-form';
import { FormField, FormItem, FormLabel, FormControl, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { EditDealFormInputs } from '@/store/forms/useEditDealForm';
import { cn } from '@/lib/utils';

interface CRMTextFieldProps {
  control: Control<EditDealFormInputs>;
  name: FieldPath<EditDealFormInputs>;
  label?: string;
  placeholder?: string;
  type?: string;
  disabled?: boolean;
  isTextArea?: boolean;
  isBudget?: boolean;
  isCompact?: boolean;
}

export function CRMTextField({
  control,
  name,
  label,
  placeholder,
  type = 'text',
  disabled,
  isTextArea,
  isBudget,
  isCompact,
}: CRMTextFieldProps) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field, fieldState }) => {
        const isNumeric = type === 'number' || isBudget;

        const [displayValue, setDisplayValue] = useState<string>(
          field.value === null || field.value === undefined ? '' : String(field.value),
        );

        useEffect(() => {
          const fieldStr =
            field.value === null || field.value === undefined ? '' : String(field.value);
          if (parseFloat(fieldStr || '') !== parseFloat(displayValue || '')) {
            setDisplayValue(fieldStr);
          }
        }, [field.value]);

        return (
          <FormItem className={isCompact ? 'flex-1 space-y-0' : 'space-y-1'}>
            {label && (
              <FormLabel className="text-[10px] font-black uppercase text-muted-foreground/50 tracking-widest block mb-1 select-none">
                {label}
              </FormLabel>
            )}
            <FormControl>
              {isTextArea ? (
                <Textarea
                  {...field}
                  value={field.value?.toString() || ''}
                  placeholder={placeholder}
                  disabled={disabled}
                  className="resize-none h-20 bg-muted/30 border-none focus-visible:ring-1 focus-visible:ring-primary rounded-xl text-sm p-3 leading-relaxed"
                />
              ) : (
                <Input
                  type={isNumeric ? 'text' : type}
                  inputMode={isNumeric ? 'decimal' : undefined}
                  placeholder={placeholder}
                  disabled={disabled}
                  className={cn(
                    'bg-muted/30 border-none focus-visible:ring-1 focus-visible:ring-primary rounded-xl text-sm',
                    isCompact ? 'h-9 text-xs' : 'h-10 font-medium',
                    fieldState.error && 'ring-1 ring-destructive',
                  )}
                  value={isNumeric ? displayValue : field.value === null || field.value === undefined ? '' : field.value.toString()}
                  onChange={(e) => {
                    if (isNumeric) {
                      const raw = e.target.value.replace(/[^\d.]/g, '');
                      setDisplayValue(raw);

                      if (raw === '') {
                        field.onChange(0);
                      } else {
                        const parsed = parseFloat(raw);
                        field.onChange(isNaN(parsed) ? 0 : parsed);
                      }
                    } else {
                      field.onChange(e.target.value);
                    }
                  }}
                  onBlur={() => {
                    field.onBlur();
                    if (isNumeric && displayValue.endsWith('.')) {
                      setDisplayValue(displayValue.slice(0, -1));
                    }
                  }}
                />
              )}
            </FormControl>
            {!isCompact && <FormMessage className="text-[11px] font-medium text-destructive" />}
          </FormItem>
        );
      }}
    />
  );
}