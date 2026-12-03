import type { IncomingMessage } from 'node:http';
import { isOriginAllowed } from '../../config/cors.js';
import { isTest } from '../../config/env.js';
import { resolveSessionUser } from '../../middleware/require-auth.js';
import { SOCKET_ERRORS } from '../../shared/index.js';
import { sessionCookieName } from '../../utils/cookies.js';
import { logger } from '../../utils/logger.js';
import { verifyGuestToken } from '../../utils/tokens.js';
import type { ChatSocket, SocketData } from '../types.js';

export function allowSocketRequest(req: IncomingMessage, callback: (error: string | null, success: boolean) => void): void {
  const origin = req.headers.origin;
  if (origin === undefined) {
    callback(null, isTest);
    return;
  }
  callback(null, isOriginAllowed(origin));
}

export function parseCookieHeader(header: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!header) {
    return result;
  }
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index <= 0) {
      continue;
    }
    const name = part.slice(0, index).trim();
    const raw = part.slice(index + 1).trim();
    try {
      result[name] = decodeURIComponent(raw);
    } catch {
      result[name] = raw;
    }
  }
  return result;
}

async function identityFromCookie(cookieHeader: string | undefined): Promise<SocketData | null> {
  const token = parseCookieHeader(cookieHeader)[sessionCookieName('user')];
  if (!token) {
    return null;
  }
  try {
    const user = await resolveSessionUser('user', token);
    if (!user) {
      return null;
    }
    const userId = user._id.toString();
    return { identityKey: `user:${userId}`, identityType: 'user', userId, country: null };
  } catch (error) {
    logger.warn({ reason: error instanceof Error ? error.message : String(error) }, 'Socket cookie auth unavailable');
    return null;
  }
}

function identityFromGuestToken(auth: unknown): SocketData | null {
  const token =
    typeof auth === 'object' && auth !== null && typeof (auth as { guestToken?: unknown }).guestToken === 'string'
      ? (auth as { guestToken: string }).guestToken
      : undefined;
  if (!token) {
    return null;
  }
  const claims = verifyGuestToken(token);
  return claims ? { identityKey: `guest:${claims.sub}`, identityType: 'guest', userId: null, country: null } : null;
}

export async function authenticateSocket(socket: ChatSocket, next: (error?: Error) => void): Promise<void> {
  const identity =
    (await identityFromCookie(socket.handshake.headers.cookie)) ?? identityFromGuestToken(socket.handshake.auth);
  if (!identity) {
    next(new Error(SOCKET_ERRORS.UNAUTHORIZED));
    return;
  }
  socket.data = identity;
  next();
}
