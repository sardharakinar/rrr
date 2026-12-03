import type { ChatMode, MatchEndReason, MatchRole, ReportReason } from '@/shared/chat.types';

export type ChatStatus = 'idle' | 'searching' | 'connected' | 'ended';

export type MessageDelivery = 'sending' | 'sent' | 'failed';

export interface ChatMessage {
  id: string;
  author: 'me' | 'stranger';
  text: string;
  at: number;
  delivery?: MessageDelivery;
}

export interface ReportInput {
  reason: ReportReason;
  details?: string;
}

export interface ChatPartner {
  country: string | null;
}

export interface ChatSessionState {
  mode: ChatMode;
  status: ChatStatus;
  matchId: string | null;
  role: MatchRole | null;
  partner: ChatPartner | null;
  startedAt: number | null;
  endedAt: number | null;
  endReason: MatchEndReason | null;
  messages: ChatMessage[];
  strangerTyping: boolean;
  canReport: boolean;
}

export interface ChatSessionActions {
  start: () => void;
  next: () => void;
  stop: () => void;
  sendMessage: (text: string) => void;
  setTyping: (isTyping: boolean) => void;
  report: (input: ReportInput) => Promise<void>;
}

export type ChatSession = ChatSessionState & ChatSessionActions;

export const END_REASON_TEXT: Record<MatchEndReason, string> = {
  partner_next: 'The stranger skipped to someone else.',
  partner_stop: 'The stranger left the chat.',
  partner_disconnected: 'The stranger disconnected.',
  self_next: 'You skipped this chat.',
  self_stop: 'You ended the chat.',
  replaced: 'This chat was moved to another tab.',
  connection_lost: 'Connection to the chat server was lost.',
};
