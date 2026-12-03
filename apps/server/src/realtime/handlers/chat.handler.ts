import { randomUUID } from 'node:crypto';
import {
  chatMessageSchema,
  ERROR_CODES,
  reportSubmitSchema,
  typingSchema,
  type ChatMessagePayload,
  type ChatMessageResult,
  type ReportSubmitPayload,
  type ReportSubmitResult,
  type TypingPayload,
} from '../../shared/index.js';
import type { MatchmakingService } from '../matchmaking/matchmaking.service.js';
import { createEventRegistrar } from '../middleware/socket-events.js';
import type { ReportStore } from '../reports/report.store.js';
import type { ChatServer, ChatSocket } from '../types.js';

const MESSAGE_LIMIT = { capacity: 10, refillPerSecond: 5 };
const TYPING_LIMIT = { capacity: 6, refillPerSecond: 2 };
const REPORT_LIMIT = { capacity: 3, refillPerSecond: 0.2 };

export interface ChatHandlerDeps {
  io: ChatServer;
  matchmaking: MatchmakingService;
  reports: ReportStore;
  onReport?: (reportId: string) => void;
}

export function registerChatHandlers(socket: ChatSocket, deps: ChatHandlerDeps): void {
  const { register } = createEventRegistrar(socket);
  const { io, matchmaking, reports } = deps;

  register<ChatMessagePayload, ChatMessageResult>(
    'chat:message',
    { schema: chatMessageSchema, rateLimit: MESSAGE_LIMIT },
    (payload) => {
      const partner = matchmaking.partnerOf(socket.id);
      if (!partner) {
        return { ok: false, code: ERROR_CODES.INVALID_STATE, message: 'You are not connected to a stranger.' };
      }
      const message = { id: randomUUID(), text: payload.text, at: new Date().toISOString() };
      io.to(partner.socketId).emit('chat:message', message);
      return { ok: true, data: { id: message.id, at: message.at } };
    },
  );

  register<TypingPayload, null>(
    'chat:typing',
    { schema: typingSchema, rateLimit: TYPING_LIMIT, ack: 'none' },
    (payload) => {
      const partner = matchmaking.partnerOf(socket.id);
      if (partner) {
        io.to(partner.socketId).emit('chat:typing', { isTyping: payload.isTyping });
      }
      return { ok: true, data: null };
    },
  );

  register<ReportSubmitPayload, ReportSubmitResult>(
    'report:submit',
    { schema: reportSubmitSchema, rateLimit: REPORT_LIMIT },
    (payload) => {
      const context = matchmaking.reportContext(socket.id, payload.matchId);
      if (!context) {
        return {
          ok: false,
          code: ERROR_CODES.INVALID_STATE,
          message: 'This chat can no longer be reported. Reports must be sent within a minute of the chat ending.',
        };
      }
      const result = reports.add(context, payload.reason, payload.details || undefined);
      if (!result.ok) {
        return result.reason === 'duplicate'
          ? { ok: false, code: ERROR_CODES.INVALID_STATE, message: 'You have already reported this stranger.' }
          : { ok: false, code: ERROR_CODES.RATE_LIMITED, message: 'You have sent too many reports. Please try again later.' };
      }
      deps.onReport?.(result.report.id);
      return { ok: true, data: { reportId: result.report.id } };
    },
  );
}
