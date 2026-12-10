'use client';

import { useState, useCallback, useRef } from 'react';
import { toast } from 'sonner';
import type { PendingAttachment } from '@/components/chat/shared/ChatComposer';

const MAX_FILE_SIZE = 10 * 1024 * 1024; 

export function useFileUpload() {
  const [attachment, setAttachment] = useState<PendingAttachment | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = useCallback(async (file: File) => {
    if (file.size > MAX_FILE_SIZE) {
      toast.error('Файл слишком большой (максимум 10 МБ)');
      return;
    }

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch('/api/messages/upload', {
        method: 'POST',
        body: formData,
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Ошибка загрузки');
      }

      const data = await res.json();
      console.log('📎 API UPLOAD RESPONSE:', data); // <-- ДОБАВЬ ЭТУ СТРОКУ

      setAttachment({
        url: data.url,
        name: data.name,
        type: data.type,
        size: data.size,
      });
    } catch (error) {
      const msg =
        error instanceof Error ? error.message : 'Не удалось загрузить файл';
      toast.error(msg);
    } finally {
      setIsUploading(false);
    }
  }, []);

  const onFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        void handleFileSelect(file);
        e.target.value = '';
      }
    },
    [handleFileSelect],
  );

  const removeAttachment = useCallback(() => {
    setAttachment(null);
  }, []);

  const clearAttachment = useCallback(() => {
    setAttachment(null);
  }, []);

  return {
    attachment,
    isUploading,
    fileInputRef,
    handleFileSelect,
    onFileChange,
    removeAttachment,
    clearAttachment,
  };
}