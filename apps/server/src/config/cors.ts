import type { CorsOptions } from 'cors';
import { env } from './env.js';

const allowedOrigins = new Set(env.CORS_ORIGINS);

export function isOriginAllowed(origin: string | undefined): boolean {
  return origin === undefined || allowedOrigins.has(origin);
}

export const corsOptions: CorsOptions = {
  origin(origin, callback) {
    callback(null, isOriginAllowed(origin));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type'],
  maxAge: 600,
};
