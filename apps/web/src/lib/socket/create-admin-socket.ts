import { io, type Socket } from 'socket.io-client';
import type { AdminClientToServerEvents, AdminServerToClientEvents } from '@/shared';
import { publicEnv } from '@/config/env';

export type AdminClientSocket = Socket<AdminServerToClientEvents, AdminClientToServerEvents>;

export function createAdminSocket(): AdminClientSocket {
  return io(`${publicEnv.NEXT_PUBLIC_SOCKET_URL}/admin`, {
    autoConnect: false,
    withCredentials: true,
    forceNew: true,
    transports: ['websocket', 'polling'],
  });
}
