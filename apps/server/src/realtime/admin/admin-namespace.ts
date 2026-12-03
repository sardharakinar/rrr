import type { Namespace, Socket } from 'socket.io';
import { resolveSessionUser } from '../../middleware/require-auth.js';
import { SOCKET_ERRORS, type AdminClientToServerEvents, type AdminServerToClientEvents } from '../../shared/index.js';
import { sessionCookieName } from '../../utils/cookies.js';
import { logger } from '../../utils/logger.js';
import { parseCookieHeader } from '../middleware/socket-auth.js';
import type { RealtimeState } from '../state.js';
import type { ChatServer } from '../types.js';

interface AdminSocketData {
  adminId: string;
  token: string;
}

type AdminNamespace = Namespace<AdminClientToServerEvents, AdminServerToClientEvents, Record<never, never>, AdminSocketData>;
type AdminSocket = Socket<AdminClientToServerEvents, AdminServerToClientEvents, Record<never, never>, AdminSocketData>;

export interface AdminNamespaceOptions {
  snapshotIntervalMs: number;
  revalidateEveryTicks: number;
}

export function registerAdminNamespace(io: ChatServer, state: RealtimeState, options: AdminNamespaceOptions): () => void {
  const admin = io.of('/admin') as unknown as AdminNamespace;

  admin.use((socket: AdminSocket, next) => {
    const token = parseCookieHeader(socket.handshake.headers.cookie)[sessionCookieName('admin')];
    void resolveSessionUser('admin', token)
      .then((user) => {
        if (!user || !token) {
          next(new Error(SOCKET_ERRORS.UNAUTHORIZED));
          return;
        }
        socket.data = { adminId: user._id.toString(), token };
        next();
      })
      .catch(() => next(new Error(SOCKET_ERRORS.UNAUTHORIZED)));
  });

  admin.on('connection', (socket: AdminSocket) => {
    socket.emit('admin:snapshot', state.live.snapshot());
  });

  const stopReports = state.reports.onAdd((report) => {
    admin.emit('admin:report-new', report);
  });

  let ticks = 0;
  const timer = setInterval(() => {
    if (admin.sockets.size === 0) {
      return;
    }
    admin.emit('admin:snapshot', state.live.snapshot());
    ticks += 1;
    if (ticks % options.revalidateEveryTicks === 0) {
      for (const socket of admin.sockets.values()) {
        void resolveSessionUser('admin', socket.data.token)
          .then((user) => {
            if (!user) {
              logger.info({ socketId: socket.id }, 'Disconnecting admin socket with revoked session');
              socket.disconnect(true);
            }
          })
          .catch(() => undefined);
      }
    }
  }, options.snapshotIntervalMs);
  timer.unref();

  return () => {
    clearInterval(timer);
    stopReports();
  };
}
