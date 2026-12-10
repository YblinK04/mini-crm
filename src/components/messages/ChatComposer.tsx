'use client';

import { useRef, type KeyboardEvent } from 'react';
import { Send, Loader2, Paperclip } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { QuickReplies } from './QuiсkReplies';
import type { PendingAttachment } from '@/components/chat/shared/ChatComposer';
import type { OutChannel } from './useChatChannel';

interface ChatComposerProps {
  text: string;
  setText: (text: string) => void;
  onSend: () => void;
  isPending: boolean;
  isUploading: boolean;
  attachment: PendingAttachment | null;
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  fileInputRef: React.RefObject<HTMLInputElement | null>; // ✅ Добавлено | null
  onQuickReply: (text: string) => void;
  outChannel: OutChannel | null;
  showChannelPicker: boolean;
}

export function ChatComposer({
  text, setText, onSend, isPending, isUploading,
  attachment, onFileChange, fileInputRef, onQuickReply,
  outChannel, showChannelPicker
}: ChatComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      onSend();
    }
  };

  const canSend = (Boolean(text.trim()) || Boolean(attachment)) && Boolean(outChannel) && !isUploading;

  return (
    <div className="flex items-end gap-2 shrink-0 pt-1">
      <QuickReplies onSelect={onQuickReply} />

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf,.doc,.docx,.xls,.xlsx,.txt"
        onChange={onFileChange}
        className="hidden"
        disabled={isPending || isUploading}
      />

      <Button
        type="button" variant="ghost" size="icon"
        onClick={() => fileInputRef.current?.click()}
        disabled={isPending || isUploading || !outChannel}
        className="h-10 w-10 shrink-0 rounded-xl text-muted-foreground hover:text-foreground"
        aria-label="Прикрепить файл" title="Прикрепить файл"
      >
        {isUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Paperclip className="h-4 w-4" />}
      </Button>

      <Textarea
        ref={textareaRef}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={handleKey}
        placeholder={
          !outChannel && !showChannelPicker ? 'Нет доступных каналов' :
          !outChannel ? 'Выберите канал выше' :
          'Написать сообщение... (Enter — отправить)'
        }
        aria-label="Текст сообщения"
        rows={1}
        disabled={!outChannel && !showChannelPicker}
        className="min-h-[40px] max-h-[120px] flex-1 resize-none text-xs rounded-xl bg-background"
      />

      <Button
        type="button" size="icon"
        onClick={onSend}
        disabled={!canSend}
        className="h-10 w-10 shrink-0 rounded-xl"
        aria-label="Отправить"
      >
        {isPending || isUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
      </Button>
    </div>
  );
}