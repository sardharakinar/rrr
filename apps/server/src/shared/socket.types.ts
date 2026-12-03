import type { ApiResponse } from './api.types.js';
import type { ChatMode, IdentityType, MatchRole, ReportReason, ServerMatchEndReason } from './chat.types.js';

export type Ack<T> = (response: ApiResponse<T>) => void;

export interface PingResult {
  serverTime: string;
}

export interface QueueJoinPayload {
  mode: ChatMode;
  mediaReady?: boolean;
  takeover?: boolean;
}

export interface QueueStateResult {
  state: 'idle' | 'searching' | 'matched';
}

export interface SessionReadyEvent {
  identityType: IdentityType;
  country: string | null;
}

export interface QueueSearchingEvent {
  mode: ChatMode;
}

export interface MatchFoundEvent {
  matchId: string;
  mode: ChatMode;
  role: MatchRole;
  partner: { country: string | null };
}

export interface MatchEndedEvent {
  matchId: string;
  reason: ServerMatchEndReason;
}

export interface ChatMessagePayload {
  text: string;
}

export interface ChatMessageResult {
  id: string;
  at: string;
}

export interface ChatMessageEvent {
  id: string;
  text: string;
  at: string;
}

export interface TypingPayload {
  isTyping: boolean;
}

export interface ReportSubmitPayload {
  matchId: string;
  reason: ReportReason;
  details?: string;
}

export interface ReportSubmitResult {
  reportId: string;
}

export interface IceServerConfig {
  urls: string[];
  username?: string;
  credential?: string;
}

export interface RtcConfigResult {
  iceServers: IceServerConfig[];
  expiresAt: string | null;
}

export interface RtcSignalBase {
  matchId: string;
}

export interface RtcDescriptionPayload extends RtcSignalBase {
  sdp: string;
}

export interface RtcCandidateInit {
  candidate: string;
  sdpMid?: string | null;
  sdpMLineIndex?: number | null;
  usernameFragment?: string | null;
}

export interface RtcCandidatePayload extends RtcSignalBase {
  candidate: RtcCandidateInit;
}

export interface RtcTransportPayload extends RtcSignalBase {
  relayed: boolean;
}

export interface RtcMediaStatePayload extends RtcSignalBase {
  audio: boolean;
  video: boolean;
}

export interface ClientToServerEvents {
  'system:ping': (ack: Ack<PingResult>) => void;
  'queue:join': (payload: QueueJoinPayload, ack: Ack<QueueStateResult>) => void;
  'queue:leave': (ack: Ack<QueueStateResult>) => void;
  'chat:next': (ack: Ack<QueueStateResult>) => void;
  'chat:stop': (ack: Ack<QueueStateResult>) => void;
  'chat:message': (payload: ChatMessagePayload, ack: Ack<ChatMessageResult>) => void;
  'chat:typing': (payload: TypingPayload) => void;
  'report:submit': (payload: ReportSubmitPayload, ack: Ack<ReportSubmitResult>) => void;
  'rtc:config': (ack: Ack<RtcConfigResult>) => void;
  'rtc:ready': (payload: RtcSignalBase) => void;
  'rtc:offer': (payload: RtcDescriptionPayload) => void;
  'rtc:answer': (payload: RtcDescriptionPayload) => void;
  'rtc:ice-candidate': (payload: RtcCandidatePayload) => void;
  'rtc:media-state': (payload: RtcMediaStatePayload) => void;
  'rtc:transport': (payload: RtcTransportPayload) => void;
}

export interface ServerToClientEvents {
  'session:ready': (event: SessionReadyEvent) => void;
  'session:replaced': () => void;
  'queue:searching': (event: QueueSearchingEvent) => void;
  'match:found': (event: MatchFoundEvent) => void;
  'match:ended': (event: MatchEndedEvent) => void;
  'chat:message': (event: ChatMessageEvent) => void;
  'chat:typing': (event: TypingPayload) => void;
  'rtc:ready': (event: RtcSignalBase) => void;
  'rtc:offer': (event: RtcDescriptionPayload) => void;
  'rtc:answer': (event: RtcDescriptionPayload) => void;
  'rtc:ice-candidate': (event: RtcCandidatePayload) => void;
  'rtc:media-state': (event: RtcMediaStatePayload) => void;
}

export const SOCKET_ERRORS = {
  UNAUTHORIZED: 'UNAUTHORIZED',
  ORIGIN_REJECTED: 'ORIGIN_REJECTED',
} as const;
