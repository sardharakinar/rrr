import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { appConfig } from '../config/app.config.js';
import { env } from '../config/env.js';
import type { UserRole } from '../shared/user.types.js';

export type SessionKind = 'user' | 'admin';

export interface SessionClaims {
  sub: string;
  role: UserRole;
  tv: number;
}

export interface GuestClaims {
  sub: string;
}

const ALGORITHM = 'HS256';

const sessionConfig: Record<SessionKind, { secret: string; ttlSeconds: number; audience: string }> = {
  user: { secret: env.JWT_SECRET, ttlSeconds: appConfig.auth.userSessionTtlSeconds, audience: 'user-session' },
  admin: { secret: env.ADMIN_JWT_SECRET, ttlSeconds: appConfig.auth.adminSessionTtlSeconds, audience: 'admin-session' },
};

const GUEST_AUDIENCE = 'guest';

export function signSessionToken(kind: SessionKind, claims: SessionClaims): string {
  const config = sessionConfig[kind];
  return jwt.sign({ role: claims.role, tv: claims.tv }, config.secret, {
    algorithm: ALGORITHM,
    subject: claims.sub,
    audience: config.audience,
    issuer: appConfig.auth.tokenIssuer,
    expiresIn: config.ttlSeconds,
  });
}

function isSessionPayload(payload: unknown): payload is SessionClaims {
  if (typeof payload !== 'object' || payload === null) {
    return false;
  }
  const value = payload as Record<string, unknown>;
  return (
    typeof value.sub === 'string' &&
    (value.role === 'user' || value.role === 'admin') &&
    typeof value.tv === 'number' &&
    Number.isInteger(value.tv)
  );
}

export function verifySessionToken(kind: SessionKind, token: string): SessionClaims | null {
  const config = sessionConfig[kind];
  try {
    const payload = jwt.verify(token, config.secret, {
      algorithms: [ALGORITHM],
      audience: config.audience,
      issuer: appConfig.auth.tokenIssuer,
    });
    return isSessionPayload(payload) ? { sub: payload.sub, role: payload.role, tv: payload.tv } : null;
  } catch {
    return null;
  }
}

export function signGuestToken(): { token: string; claims: GuestClaims; expiresAt: Date } {
  const sub = `g_${randomUUID()}`;
  const ttl = appConfig.auth.guestTokenTtlSeconds;
  const token = jwt.sign({}, env.GUEST_TOKEN_SECRET, {
    algorithm: ALGORITHM,
    subject: sub,
    audience: GUEST_AUDIENCE,
    issuer: appConfig.auth.tokenIssuer,
    expiresIn: ttl,
  });
  return { token, claims: { sub }, expiresAt: new Date(Date.now() + ttl * 1000) };
}

export function verifyGuestToken(token: string): GuestClaims | null {
  try {
    const payload = jwt.verify(token, env.GUEST_TOKEN_SECRET, {
      algorithms: [ALGORITHM],
      audience: GUEST_AUDIENCE,
      issuer: appConfig.auth.tokenIssuer,
    });
    if (typeof payload === 'object' && typeof payload.sub === 'string' && payload.sub.startsWith('g_')) {
      return { sub: payload.sub };
    }
    return null;
  } catch {
    return null;
  }
}
