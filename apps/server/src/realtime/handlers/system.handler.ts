import type { PingResult } from '../../shared/index.js';
import { createEventRegistrar } from '../middleware/socket-events.js';
import type { ChatSocket } from '../types.js';

export function registerSystemHandlers(socket: ChatSocket): void {
  const { register } = createEventRegistrar(socket);
  register<undefined, PingResult>('system:ping', { schema: null, rateLimit: { capacity: 5, refillPerSecond: 1 } }, () => ({
    ok: true,
    data: { serverTime: new Date().toISOString() },
  }));
}
