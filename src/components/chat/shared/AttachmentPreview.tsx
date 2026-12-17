'use client';

import { X, FileText, Download } from 'lucide-react';

interface AttachmentPreviewProps {
  url: string;
  name: string;
  type: 'image' | 'document';
  size?: number | null;
  removable?: boolean;
  onRemove?: () => void;
  compact?: boolean;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

export function AttachmentPreview({
  url,
  name,
  type,
  size,
  removable = false,
  onRemove,
  compact = false,
}: AttachmentPreviewProps) {
  if (type === 'image') {
    return (
      <div
        className={`relative group ${compact ? 'max-w-[240px]' : 'max-w-[320px]'}`}
      >
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="block rounded-lg overflow-hidden border border-border/50 bg-muted/30"
        >
          <img
            src={url}
            alt={name}
            className="w-full h-auto object-contain max-h-[300px]"
            loading="lazy"
          />
        </a>
        {removable && onRemove && (
          <button
            type="button"
            onClick={onRemove}
            className="absolute -top-2 -right-2 h-6 w-6 rounded-full bg-destructive text-destructive-foreground opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity flex items-center justify-center shadow-md"
            title="Удалить"
          >
            <X className="h-3 w-3" />
          </button>
        )}
        {!removable && (
          <div className="mt-1 flex items-center gap-2 text-[10px] text-muted-foreground">
            <Download className="h-3 w-3" />
            <span className="truncate">{name}</span>
            {size && <span>· {formatFileSize(size)}</span>}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`relative group flex items-center gap-3 p-3 rounded-lg border border-border/50 bg-muted/30 ${
        compact ? 'max-w-[240px]' : 'max-w-[320px]'
      }`}
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
        <FileText className="h-5 w-5" />
      </div>
      <div className="min-w-0 flex-1">
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          download={name}
          className="block text-xs font-medium truncate hover:text-primary transition-colors"
          title={name}
        >
          {name}
        </a>
        {size && (
          <p className="text-[10px] text-muted-foreground mt-0.5">
            {formatFileSize(size)}
          </p>
        )}
      </div>
      {removable && onRemove ? (
        <button
          type="button"
          onClick={onRemove}
          className="h-6 w-6 rounded-full hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors flex items-center justify-center"
          title="Удалить"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      ) : (
        <a
          href={url}
          download={name}
          className="h-8 w-8 rounded-full hover:bg-primary/10 text-muted-foreground hover:text-primary transition-colors flex items-center justify-center"
          title="Скачать"
        >
          <Download className="h-4 w-4" />
        </a>
      )}
    </div>
  );
}