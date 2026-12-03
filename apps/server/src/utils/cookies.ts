import type { CookieOptions, Response } from 'express';
import { appConfig } from '../config/app.config.js';
import { env, isProduction } from '../config/env.js';
import type { SessionKind } from './tokens.js';

const ttlSeconds: Record<SessionKind, number> = {
  user: appConfig.auth.userSessionTtlSeconds,
  admin: appConfig.auth.adminSessionTtlSeconds,
};

export function sessionCookieName(kind: SessionKind): string {
  return appConfig.auth.cookies[kind];
}

function baseOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'lax',
    path: '/',
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  };
}

export function setSessionCookie(res: Response, kind: SessionKind, token: string): void {
  res.cookie(sessionCookieName(kind), token, { ...baseOptions(), maxAge: ttlSeconds[kind] * 1000 });
}

export function clearSessionCookie(res: Response, kind: SessionKind): void {
  res.clearCookie(sessionCookieName(kind), baseOptions());
}
