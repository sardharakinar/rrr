import type { Request, RequestHandler } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import type { RateLimitRule, RateLimitSettings } from '../config/app.config.js';
import { ERROR_CODES } from '../shared/index.js';
import { sendFailure } from '../utils/api-response.js';

export type RateLimiters = Record<keyof RateLimitSettings, RequestHandler>;

function clientKey(req: Request): string {
  return ipKeyGenerator(req.ip ?? 'unknown');
}

function emailKey(req: Request): string {
  const body: unknown = req.body;
  const email =
    typeof body === 'object' && body !== null && typeof (body as { email?: unknown }).email === 'string'
      ? (body as { email: string }).email.trim().toLowerCase().slice(0, 254)
      : '';
  return `${clientKey(req)}|${email}`;
}

function createLimiter(rule: RateLimitRule, keyGenerator: (req: Request) => string, message: string): RequestHandler {
  return rateLimit({
    windowMs: rule.windowMs,
    limit: rule.limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator,
    handler: (_req, res) => {
      sendFailure(res, 429, ERROR_CODES.RATE_LIMITED, message);
    },
  });
}

export function createRateLimiters(settings: RateLimitSettings): RateLimiters {
  return {
    global: createLimiter(settings.global, clientKey, 'Too many requests. Please slow down.'),
    login: createLimiter(settings.login, emailKey, 'Too many login attempts. Please try again later.'),
    register: createLimiter(settings.register, clientKey, 'Too many accounts created. Please try again later.'),
    guest: createLimiter(settings.guest, clientKey, 'Too many guest sessions. Please try again later.'),
    adminLogin: createLimiter(settings.adminLogin, emailKey, 'Too many login attempts. Please try again later.'),
    account: createLimiter(settings.account, clientKey, 'Too many account changes. Please try again later.'),
  };
}
