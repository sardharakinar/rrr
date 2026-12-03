import {
  rtcCandidateSchema,
  rtcDescriptionSchema,
  rtcMediaStateSchema,
  rtcSignalSchema,
  rtcTransportSchema,
  type MatchRole,
  type RtcCandidatePayload,
  type RtcConfigResult,
  type RtcDescriptionPayload,
  type RtcMediaStatePayload,
  type RtcSignalBase,
  type RtcTransportPayload,
} from '../../shared/index.js';
import type { MatchmakingService } from '../matchmaking/matchmaking.service.js';
import { createEventRegistrar, type EventResult } from '../middleware/socket-events.js';
import { iceConfigFromEnv } from '../rtc/ice-config.js';
import type { ChatServer, ChatSocket } from '../types.js';

const CONFIG_LIMIT = { capacity: 5, refillPerSecond: 0.5 };
const DESCRIPTION_LIMIT = { capacity: 6, refillPerSecond: 1 };
const CANDIDATE_LIMIT = { capacity: 60, refillPerSecond: 20 };
const STATE_LIMIT = { capacity: 10, refillPerSecond: 2 };

const DROPPED: EventResult<null> = { ok: true, data: null };

export interface RtcHandlerDeps {
  io: ChatServer;
  matchmaking: MatchmakingService;
  getIceConfig?: () => RtcConfigResult;
}

export function registerRtcHandlers(socket: ChatSocket, deps: RtcHandlerDeps): void {
  const { register } = createEventRegistrar(socket);
  const { io, matchmaking } = deps;
  const getIceConfig = deps.getIceConfig ?? iceConfigFromEnv;

  const partnerFor = (matchId: string, requiredRole?: MatchRole): string | null => {
    const info = matchmaking.matchInfo(socket.id);
    if (!info || info.match.id !== matchId || info.match.mode !== 'video') {
      return null;
    }
    if (requiredRole && info.role !== requiredRole) {
      return null;
    }
    return info.partnerSocketId;
  };

  register<undefined, RtcConfigResult>('rtc:config', { schema: null, rateLimit: CONFIG_LIMIT }, () => ({
    ok: true,
    data: getIceConfig(),
  }));

  register<RtcSignalBase, null>('rtc:ready', { schema: rtcSignalSchema, rateLimit: DESCRIPTION_LIMIT, ack: 'none' }, (payload) => {
    const partner = partnerFor(payload.matchId);
    if (partner) {
      io.to(partner).emit('rtc:ready', { matchId: payload.matchId });
    }
    return DROPPED;
  });

  register<RtcDescriptionPayload, null>('rtc:offer', { schema: rtcDescriptionSchema, rateLimit: DESCRIPTION_LIMIT, ack: 'none' }, (payload) => {
    const partner = partnerFor(payload.matchId, 'initiator');
    if (partner) {
      io.to(partner).emit('rtc:offer', { matchId: payload.matchId, sdp: payload.sdp });
    }
    return DROPPED;
  });

  register<RtcDescriptionPayload, null>('rtc:answer', { schema: rtcDescriptionSchema, rateLimit: DESCRIPTION_LIMIT, ack: 'none' }, (payload) => {
    const partner = partnerFor(payload.matchId, 'receiver');
    if (partner) {
      io.to(partner).emit('rtc:answer', { matchId: payload.matchId, sdp: payload.sdp });
    }
    return DROPPED;
  });

  register<RtcCandidatePayload, null>('rtc:ice-candidate', { schema: rtcCandidateSchema, rateLimit: CANDIDATE_LIMIT, ack: 'none' }, (payload) => {
    const partner = partnerFor(payload.matchId);
    if (partner) {
      io.to(partner).emit('rtc:ice-candidate', { matchId: payload.matchId, candidate: payload.candidate });
    }
    return DROPPED;
  });

  register<RtcTransportPayload, null>('rtc:transport', { schema: rtcTransportSchema, rateLimit: STATE_LIMIT, ack: 'none' }, (payload) => {
    matchmaking.setTransport(socket.id, payload.matchId, payload.relayed);
    return DROPPED;
  });

  register<RtcMediaStatePayload, null>('rtc:media-state', { schema: rtcMediaStateSchema, rateLimit: STATE_LIMIT, ack: 'none' }, (payload) => {
    const partner = partnerFor(payload.matchId);
    if (partner) {
      io.to(partner).emit('rtc:media-state', { matchId: payload.matchId, audio: payload.audio, video: payload.video });
    }
    return DROPPED;
  });
}
