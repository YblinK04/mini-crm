import type { MessageChannel } from '@/lib/channels/types';
import type { PendingAttachment } from '@/components/chat/shared/ChatComposer';

export interface MessageJSON {
  id: string;
  direction: 'IN' | 'OUT';
  channel: MessageChannel;
  content: string;
  createdAt: string;
  externalChatId?: string | null;
  editedAt?: string | null;
  deletedAt?: string | null;
  attachments?: {
    url: string;
    name: string;
    type: 'image' | 'document';
    size: number;
  } | null;
  rawPayload?: {
    systemType?: 'channel_transfer' | string;
    authorId?: string;
    [key: string]: unknown; 
  } | null;
}

const FETCH_TIMEOUT_MS = 15_000;

async function parseError(res: Response): Promise<string> {
  const raw: unknown = await res.json().catch(() => null);
  if (
    raw !== null &&
    typeof raw === 'object' &&
    'error' in raw &&
    typeof (raw as { error: unknown }).error === 'string'
  ) {
    return (raw as { error: string }).error;
  }
  return `Ошибка ${res.status}`;
}

function assertMessageArray(raw: unknown): asserts raw is MessageJSON[] {
  if (!Array.isArray(raw)) {
    throw new Error('Некорректный ответ сервера');
  }
  for (const item of raw) {
    if (
      !item ||
      typeof item !== 'object' ||
      typeof (item as { id?: unknown }).id !== 'string'
    ) {
      throw new Error('Некорректный ответ сервера');
    }
  }
}

export async function fetchDealMessages(
  dealId: string,
): Promise<MessageJSON[]> {
  const res = await fetch(
    `/api/messages?dealId=${encodeURIComponent(dealId)}`,
    { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) },
  );
  if (!res.ok) throw new Error(await parseError(res));
  const raw: unknown = await res.json();
  assertMessageArray(raw);
  return raw;
}

export async function sendDealMessage(
  dealId: string,
  text: string,
  channel?: 'TELEGRAM' | 'WEB',
  attachment?: PendingAttachment | null,
): Promise<MessageJSON> {
  const res = await fetch('/api/messages/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ 
      dealId, 
      text, 
      channel,
      attachments: attachment || null, 
    }),
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(await parseError(res));
  return res.json();
}