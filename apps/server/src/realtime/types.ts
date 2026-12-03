import type { Server, Socket } from 'socket.io';
import type { ClientToServerEvents, IdentityType, ServerToClientEvents } from '../shared/index.js';

export type InterServerEvents = Record<never, never>;

export interface SocketData {
  identityKey: string;
  identityType: IdentityType;
  userId: string | null;
  country: string | null;
}

export type ChatServer = Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;
export type ChatSocket = Socket<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;
