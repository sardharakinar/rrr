import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';
import { appConfig } from '../config/app.config.js';
import { env } from '../config/env.js';
import type { RtcConfigResult } from '../shared/index.js';
import { logger } from '../utils/logger.js';
import { registerAdminNamespace } from './admin/admin-namespace.js';
import { clientIp, countryResolverFromEnv, type HandshakeLike } from './geo/country-resolver.js';
import { registerChatHandlers } from './handlers/chat.handler.js';
import { registerMatchmakingHandlers } from './handlers/matchmaking.handler.js';
import { registerRtcHandlers } from './handlers/rtc.handler.js';
import { registerSystemHandlers } from './handlers/system.handler.js';
import type { MatchmakingService } from './matchmaking/matchmaking.service.js';
import { ConnectionLimiter } from './middleware/connection-limiter.js';
import { allowSocketRequest, authenticateSocket } from './middleware/socket-auth.js';
import type { ReportStore } from './reports/report.store.js';
import { createRealtimeState, type RealtimeState, type RealtimeStateOptions } from './state.js';
import type { ChatServer } from './types.js';

export interface RealtimeOptions extends RealtimeStateOptions {
  state?: RealtimeState;
  sweepIntervalMs?: number;
  pairIntervalMs?: number;
  adminSnapshotIntervalMs?: number;
  getIceConfig?: () => RtcConfigResult;
  resolveCountry?: (handshake: HandshakeLike) => string | null;
  connectionLimits?: { maxConcurrent: number; maxPerMinute: number };
}

export interface Realtime {
  io: ChatServer;
  state: RealtimeState;
  matchmaking: MatchmakingService;
  reports: ReportStore;
  close: () => Promise<void>;
}

export function createRealtime(httpServer: HttpServer, options: RealtimeOptions = {}): Realtime {
  const state = options.state ?? createRealtimeState(options);
  const { matchmaking, reports, live } = state;
  const resolveCountry = options.resolveCountry ?? countryResolverFromEnv();
  const limiter = new ConnectionLimiter(
    options.connectionLimits ?? {
      maxConcurrent: env.SOCKET_MAX_CONNECTIONS_PER_IP,
      maxPerMinute: env.SOCKET_CONNECTIONS_PER_MINUTE_PER_IP,
    },
  );
  const limiterKeys = new Map<string, string>();

  const io: ChatServer = new Server(httpServer, {
    cors: {
      origin: env.CORS_ORIGINS,
      credentials: true,
    },
    allowRequest: allowSocketRequest,
    maxHttpBufferSize: appConfig.socket.maxHttpBufferSize,
    pingInterval: appConfig.socket.pingIntervalMs,
    pingTimeout: appConfig.socket.pingTimeoutMs,
    serveClient: false,
  });
  state.attachIo(io);

  io.use((socket, next) => {
    const admitted = limiter.admit(clientIp(socket.handshake, env.TRUST_PROXY));
    if (!admitted.ok) {
      next(new Error('RATE_LIMITED'));
      return;
    }
    limiterKeys.set(socket.id, admitted.key);
    next();
  });

  io.use((socket, next) => {
    void authenticateSocket(socket, (error) => {
      if (!error) {
        socket.data.country = resolveCountry(socket.handshake);
      }
      next(error);
    });
  });

  io.on('connection', (socket) => {
    const limiterKey = limiterKeys.get(socket.id);
    limiterKeys.delete(socket.id);
    if (limiterKey) {
      limiter.opened(limiterKey);
    }
    matchmaking.connect({
      socketId: socket.id,
      identityKey: socket.data.identityKey,
      identityType: socket.data.identityType,
      country: socket.data.country,
    });
    registerSystemHandlers(socket);
    registerMatchmakingHandlers(socket, matchmaking);
    registerChatHandlers(socket, { io, matchmaking, reports });
    registerRtcHandlers(socket, { io, matchmaking, ...(options.getIceConfig ? { getIceConfig: options.getIceConfig } : {}) });
    socket.emit('session:ready', { identityType: socket.data.identityType, country: socket.data.country });

    socket.on('disconnect', () => {
      matchmaking.disconnect(socket.id);
      live.recordDisconnect();
      if (limiterKey) {
        limiter.closed(limiterKey);
      }
    });
  });

  const stopAdmin = registerAdminNamespace(io, state, {
    snapshotIntervalMs: options.adminSnapshotIntervalMs ?? appConfig.socket.adminSnapshotIntervalMs,
    revalidateEveryTicks: 15,
  });

  const sweepTimer = setInterval(() => {
    limiter.prune();
    for (const socketId of limiterKeys.keys()) {
      if (!io.sockets.sockets.has(socketId)) {
        limiterKeys.delete(socketId);
      }
    }
    const removed = matchmaking.sweep((socketId) => io.sockets.sockets.has(socketId));
    if (removed > 0) {
      logger.warn({ removed }, 'Swept stale matchmaking sessions');
    }
  }, options.sweepIntervalMs ?? appConfig.socket.sweepIntervalMs);
  sweepTimer.unref();

  const pairTimer = setInterval(() => {
    matchmaking.pairWaiting();
  }, options.pairIntervalMs ?? appConfig.socket.pairIntervalMs);
  pairTimer.unref();

  return {
    io,
    state,
    matchmaking,
    reports,
    close: async () => {
      clearInterval(sweepTimer);
      clearInterval(pairTimer);
      stopAdmin();
      await io.close();
    },
  };
}
