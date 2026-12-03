import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '@/shared';
import { publicEnv } from '@/config/env';

export type ChatClientSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export interface ChatSocketAuth {
  guestToken?: string;
}

export function createChatSocket(auth: ChatSocketAuth = {}): ChatClientSocket {
  return io(publicEnv.NEXT_PUBLIC_SOCKET_URL, {
    autoConnect: false,
    withCredentials: true,
    transports: ['websocket', 'polling'],
    reconnectionAttempts: 5,
    auth,
  });
}
