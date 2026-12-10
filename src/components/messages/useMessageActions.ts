import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { messagesKeys } from './useMessage';
import type { MessageJSON } from './api';

export function useMessageActions(dealId: string) {
  const qc = useQueryClient();
  const queryKey = messagesKeys.byDeal(dealId);
  
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');
  const [isEditingPending, setIsEditingPending] = useState(false);

  const [pendingDeleteMessage, setPendingDeleteMessage] = useState<MessageJSON | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const startEdit = (msg: MessageJSON) => {
    setEditingId(msg.id);
    setEditingText(msg.content);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditingText('');
  };

  const saveEdit = async (msgId: string) => {
    if (!editingText.trim() || isEditingPending) return;
    
    setIsEditingPending(true);
    try {
      const res = await fetch(`/api/messages/${msgId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: editingText.trim() }),
      });
      
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Ошибка сервера');
      }

      qc.invalidateQueries({ queryKey });
      toast.success('Сообщение обновлено');
      cancelEdit();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Не удалось обновить');
    } finally {
      setIsEditingPending(false);
    }
  };

  const requestDelete = (msg: MessageJSON) => {
    setPendingDeleteMessage(msg);
  };

  const cancelDelete = () => {
    setPendingDeleteMessage(null);
  };

  const confirmDelete = async () => {
    if (!pendingDeleteMessage || isDeleting) return;

    setIsDeleting(true);
    try {
      const res = await fetch(`/api/messages/${pendingDeleteMessage.id}`, { 
        method: 'DELETE' 
      });
      
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Ошибка сервера');
      }

      qc.invalidateQueries({ queryKey });
      toast.success('Сообщение удалено');
      setPendingDeleteMessage(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Не удалось удалить');
    } finally {
      setIsDeleting(false);
    }
  };

  return {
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
  };
}