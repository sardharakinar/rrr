import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { appConfig, rateLimitSettings, scaleRateLimits, type RateLimitSettings } from './config/app.config.js';
import { corsOptions } from './config/cors.js';
import { env } from './config/env.js';
import { errorHandler } from './middleware/error-handler.js';
import { notFoundHandler } from './middleware/not-found.js';
import { requireTrustedOrigin } from './middleware/origin-check.js';
import { createRateLimiters } from './middleware/rate-limiters.js';
import { createAdminRouter } from './modules/admin/admin.routes.js';
import { createAdminAuthRouter, createAuthRouter } from './modules/auth/auth.routes.js';
import { healthRouter } from './modules/health/health.routes.js';
import { createUsersRouter } from './modules/users/users.routes.js';
import type { RealtimeState } from './realtime/state.js';

export interface AppOptions {
  rateLimits?: Partial<RateLimitSettings>;
  realtime?: RealtimeState;
}

export function createApp(options: AppOptions = {}): Express {
  const app = express();
  const prefix = appConfig.apiPrefix;
  const limiters = createRateLimiters({ ...scaleRateLimits(rateLimitSettings, env.RATE_LIMIT_MULTIPLIER), ...options.rateLimits });

  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY ? 1 : false);

  app.use(helmet());
  app.use((_req, res, next) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    next();
  });
  app.use(cors(corsOptions));
  app.use(cookieParser());
  app.use(express.json({ limit: appConfig.http.jsonBodyLimit }));

  app.use(prefix, limiters.global);
  app.use(`${prefix}/health`, healthRouter);

  app.use(prefix, requireTrustedOrigin);
  app.use(`${prefix}/auth`, createAuthRouter(limiters));
  app.use(`${prefix}/users`, createUsersRouter(limiters));
  app.use(`${prefix}/admin/auth`, createAdminAuthRouter(limiters));
  app.use(`${prefix}/admin`, createAdminRouter(() => options.realtime ?? null));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
