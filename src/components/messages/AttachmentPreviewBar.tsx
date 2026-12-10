'use client';

import { X } from 'lucide-react';
import type { PendingAttachment } from '@/components/chat/shared/ChatComposer';

interface AttachmentPreviewBarProps {
  attachment: PendingAttachment;
  onRemove: () => void;
  disabled?: boolean;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

export function AttachmentPreviewBar({
  attachment,
  onRemove,
  disabled = false,
}: AttachmentPreviewBarProps) {
  return (
    <div className="flex items-center gap-2 rounded-xl border border-border/50 bg-muted/30 p-2 shrink-0">
      {attachment.type === 'image' ? (
        <img
          src={attachment.url}
          alt={attachment.name}
          className="h-10 w-10 shrink-0 rounded-lg object-cover"
        />
      ) : (
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary text-[10px] font-bold uppercase">
          {attachment.name.split('.').pop()?.slice(0, 4) || 'FILE'}
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-medium">{attachment.name}</p>
        <p className="text-[10px] text-muted-foreground">
          {formatFileSize(attachment.size)}
        </p>
      </div>
      <button
        type="button"
        onClick={onRemove}
        disabled={disabled}
        className="h-6 w-6 shrink-0 rounded-full hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors flex items-center justify-center"
        aria-label="Удалить вложение"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}