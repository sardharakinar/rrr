import { Router } from 'express';
import type { RateLimiters } from '../../middleware/rate-limiters.js';
import { requireAdmin, requireUser } from '../../middleware/require-auth.js';
import { requireDatabase } from '../../middleware/require-database.js';
import { validateBody } from '../../middleware/validate.js';
import { loginSchema, registerSchema } from '../../shared/index.js';
import * as auth from './auth.controller.js';

export function createAuthRouter(limiters: RateLimiters): Router {
  const router = Router();
  router.post('/guest', limiters.guest, auth.issueGuestToken);
  router.post('/register', limiters.register, requireDatabase, validateBody(registerSchema), auth.register);
  router.post('/login', limiters.login, requireDatabase, validateBody(loginSchema), auth.login);
  router.post('/logout', auth.logout);
  router.get('/me', requireDatabase, requireUser, auth.me);
  router.get('/session', requireDatabase, auth.session);
  return router;
}

export function createAdminAuthRouter(limiters: RateLimiters): Router {
  const router = Router();
  router.post('/login', limiters.adminLogin, requireDatabase, validateBody(loginSchema), auth.adminLogin);
  router.post('/logout', auth.adminLogout);
  router.get('/me', requireDatabase, requireAdmin, auth.me);
  return router;
}
