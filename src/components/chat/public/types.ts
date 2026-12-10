export interface ChatMessageAttachment {
  url: string;
  name: string;
  type: 'image' | 'document';
  size: number;
}

export interface ChatMessage {
  id: string;
  direction: 'IN' | 'OUT';
  content: string;
  createdAt: string;
  attachments?: ChatMessageAttachment | null;
}

export interface PublicChatOrganization {
  name: string;
  companyLogo?: string | null;
}

export interface ActiveChatData {
  status: 'active';
  id: string;
  organization: PublicChatOrganization;
  contactName: string | null;
  messages: ChatMessage[];
}

export interface BlockedChatData {
  status: 'blocked';
  organizationName: string;
  contactFirstName: string | null;
}

export interface ClosedChatData {
  status: 'closed';
  organizationName: string;
  contactFirstName: string | null;
}

export interface ExpiredChatData {
  status: 'expired';
  organizationName: string;
}

export interface NotFoundChatData {
  status: 'not_found';
}

export type ChatState =
  | ActiveChatData
  | BlockedChatData
  | ClosedChatData
  | ExpiredChatData
  | NotFoundChatData;

export type NonActiveChatData = Exclude<ChatState, ActiveChatData>;