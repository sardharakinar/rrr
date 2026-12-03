import type { Express } from 'express';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import type { RateLimitSettings } from '../../src/config/app.config.js';

export const ORIGIN = 'http://localhost:3000';
export const API = '/api/v1';

const generous = { windowMs: 60_000, limit: 10_000 };

export const relaxedRateLimits: RateLimitSettings = {
  global: generous,
  login: generous,
  register: generous,
  guest: generous,
  adminLogin: generous,
  account: generous,
};

export function createTestApp(rateLimits: Partial<RateLimitSettings> = relaxedRateLimits): Express {
  return createApp({ rateLimits });
}

export function agentFor(app: Express) {
  const agent = request.agent(app);
  return {
    agent,
    get: (path: string) => agent.get(`${API}${path}`).set('Origin', ORIGIN),
    post: (path: string, body?: object) => agent.post(`${API}${path}`).set('Origin', ORIGIN).send(body ?? {}),
    patch: (path: string, body?: object) => agent.patch(`${API}${path}`).set('Origin', ORIGIN).send(body ?? {}),
    delete: (path: string, body?: object) => agent.delete(`${API}${path}`).set('Origin', ORIGIN).send(body ?? {}),
  };
}

export const validUser = {
  username: 'night_owl',
  email: 'Night.Owl@Example.com',
  password: 'correct-horse-42',
  confirmPassword: 'correct-horse-42',
  acceptTerms: true,
};

export function setCookieHeader(res: { headers: Record<string, unknown> }): string[] {
  const value = res.headers['set-cookie'];
  return Array.isArray(value) ? (value as string[]) : typeof value === 'string' ? [value] : [];
}
