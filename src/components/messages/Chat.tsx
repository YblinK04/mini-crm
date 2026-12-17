'use client';

import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { MessageSquare, Globe, MessageCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useDealMessages } from './useMessage';
import { useChatChannel, type OutChannel } from './useChatChannel';
import { MessageBubble } from './MessageBubble';
import { TransferChannelPopover } from './TransferChannelDialog';
import { useFileUpload } from './useFileUpload';
import { AttachmentPreviewBar } from './AttachmentPreviewBar';
import { useMessageActions } from './useMessageActions';
import { InlineEditBubble } from './InlineEditBubble';
import { ChatComposer } from './ChatComposer';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';

interface ChatProps {
  dealId: string;
  webToken?: string | null;
  hasTelegramContact?: boolean;
  className?: string;
}

const SCROLL_BOTTOM_THRESHOLD = 40;

export function Chat({
  dealId,
  webToken = null,
  hasTelegramContact = false,
  className,
}: ChatProps) {
  const { data: messages = [], isLoading, send } = useDealMessages(dealId);
  const [text, setText] = useState('');
  const [isTransferOpen, setIsTransferOpen] = useState(false);

  const {
    attachment,
    isUploading,
    fileInputRef,
    onFileChange,
    removeAttachment,
    clearAttachment,
  } = useFileUpload();

  const {
    outChannel,
    setOutChannel,
    availableChannels,
    showChannelPicker,
    noChannelAvailable,
  } = useChatChannel(messages, hasTelegramContact, webToken);

  const {
    editingId,
    editingText,
    isEditingPending,
    setEditingText,
    startEdit,
    cancelEdit,
    saveEdit,
    pendingDeleteMessage,
    isDeleting,
    requestDelete,
    cancelDelete,
    confirmDelete,
  } = useMessageActions(dealId);

  const scrollRef = useRef<HTMLDivElement>(null);
  const isAtBottomRef = useRef(true);
  useEffect(() => {
    const el = scrollRef.current;
    if (el && isAtBottomRef.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages]);

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    isAtBottomRef.current =
      el.scrollHeight - el.scrollTop - el.clientHeight < SCROLL_BOTTOM_THRESHOLD;
  };

  const handleSend = async () => {
    const trimmed = text.trim();
    if ((!trimmed && !attachment) || send.isPending || !outChannel) return;

    const currentAttachment = attachment;
    setText('');
    clearAttachment();

    try {
      await send.mutateAsync({
        text: trimmed || '📎 Вложение',
        channel: outChannel,
        attachment: currentAttachment,
      });
    } catch {
      toast.error('Не удалось отправить сообщение');
      setText((prev) => (prev.length > 0 ? prev : trimmed));
    }
  };

  const handleQuickReplySelect = (replyText: string) => {
    setText((prev) => {
      const trimmedPrev = prev.trim();
      return trimmedPrev ? `${trimmedPrev} ${replyText}` : replyText;
    });
    setTimeout(() => {
      const textarea = document.querySelector('textarea');
      if (textarea instanceof HTMLTextAreaElement) textarea.focus();
    }, 50);
  };

  return (
    <div className={cn('flex flex-col w-full max-w-4xl mx-auto gap-2', className ?? 'h-[400px] md:h-[500px]')}>
      <div className="flex items-center justify-between gap-2 shrink-0">
        <span className="text-[10px] font-black uppercase text-muted-foreground/50 tracking-widest">
          Чат {messages.length > 0 && `(${messages.length})`}
        </span>

        <div className="flex items-center gap-1">
          {showChannelPicker && (
            <Select
              value={outChannel ?? ''}
              onValueChange={(v) => setOutChannel(v as OutChannel)}
            >
              <SelectTrigger
                className="h-7 w-auto gap-1 text-[11px] rounded-md px-2"
                aria-label="Выбор канала для ответа"
              >
                <SelectValue placeholder="Канал" />
              </SelectTrigger>
              <SelectContent>
                {availableChannels.includes('TELEGRAM') && (
                  <SelectItem value="TELEGRAM">
                    <span className="flex items-center gap-1.5">
                      <MessageCircle className="h-3 w-3" aria-hidden="true" />
                      Telegram
                    </span>
                  </SelectItem>
                )}
                {availableChannels.includes('WEB') && (
                  <SelectItem value="WEB">
                    <span className="flex items-center gap-1.5">
                      <Globe className="h-3 w-3" aria-hidden="true" />
                      Веб-чат
                    </span>
                  </SelectItem>
                )}
              </SelectContent>
            </Select>
          )}

          <TransferChannelPopover
            dealId={dealId}
            open={isTransferOpen}
            onOpenChange={setIsTransferOpen}
          />
        </div>
      </div>
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="flex-1 min-h-0 overflow-y-auto rounded-xl border border-muted-foreground/15 bg-muted/10 p-3 space-y-2 scrollbar-thin"
      >
        {isLoading ? (
          <div className="flex items-center justify-center h-full text-xs text-muted-foreground">
            Загрузка...
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center text-xs text-muted-foreground/60 gap-2">
            <MessageSquare className="w-6 h-6 opacity-40" aria-hidden="true" />
            <span>
              Сообщений пока нет.
              {noChannelAvailable
                ? ' Сгенерируйте ссылку на веб-чат или привяжите Telegram-контакт.'
                : ' Как только клиент напишет — они появятся здесь.'}
            </span>
          </div>
        ) : (
          messages.map((m) =>
            editingId === m.id ? (
              <InlineEditBubble
                key={m.id}
                text={editingText}
                isOut={m.direction === 'OUT'}
                isPending={isEditingPending}
                onChangeText={setEditingText}
                onSave={() => void saveEdit(m.id)}
                onCancel={cancelEdit}
              />
            ) : (
              <MessageBubble
                key={m.id}
                message={m}
                onEdit={startEdit}
                onDelete={requestDelete}
              />
            ),
          )
        )}
      </div>
      {attachment && (
        <AttachmentPreviewBar
          attachment={attachment}
          onRemove={removeAttachment}
          disabled={send.isPending}
        />
      )}
      <ChatComposer
        text={text}
        setText={setText}
        onSend={() => void handleSend()}
        isPending={send.isPending}
        isUploading={isUploading}
        attachment={attachment}
        onFileChange={onFileChange}
        fileInputRef={fileInputRef}
        onQuickReply={handleQuickReplySelect}
        outChannel={outChannel}
        showChannelPicker={showChannelPicker}
      />
      <ConfirmDialog
        open={Boolean(pendingDeleteMessage)}
        onOpenChange={(open) => {
          if (!open) cancelDelete();
        }}
        title="Удалить сообщение?"
        description="Это действие нельзя отменить. Сообщение будет помечено как удалённое и перестанет отображаться в чате."
        confirmLabel="Удалить"
        cancelLabel="Отмена"
        variant="destructive"
        onConfirm={() => void confirmDelete()}
        isPending={isDeleting}
      />
    </div>
  );
}