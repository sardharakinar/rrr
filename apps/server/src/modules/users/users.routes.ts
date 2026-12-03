import { Router, type Request, type Response } from 'express';
import type { RateLimiters } from '../../middleware/rate-limiters.js';
import { authUser, requireUser } from '../../middleware/require-auth.js';
import { requireDatabase } from '../../middleware/require-database.js';
import { validateBody } from '../../middleware/validate.js';
import { toUserDto } from '../../models/user.model.js';
import {
  changePasswordSchema,
  changeUsernameSchema,
  deleteAccountSchema,
  type AuthUserResponse,
  type ChangePasswordInput,
  type ChangeUsernameInput,
  type DeleteAccountInput,
} from '../../shared/index.js';
import { sendSuccess } from '../../utils/api-response.js';
import { clearSessionCookie } from '../../utils/cookies.js';
import { issueSession } from '../auth/auth.controller.js';
import { changePassword, changeUsername, deleteAccount } from './users.service.js';

async function updateUsername(req: Request, res: Response): Promise<void> {
  const { username } = req.body as ChangeUsernameInput;
  const user = await changeUsername(authUser(req), username);
  const body: AuthUserResponse = { user: toUserDto(user) };
  sendSuccess(res, body);
}

async function updatePassword(req: Request, res: Response): Promise<void> {
  const { currentPassword, newPassword } = req.body as ChangePasswordInput;
  const user = await changePassword(authUser(req), currentPassword, newPassword);
  issueSession(res, 'user', user);
  const body: AuthUserResponse = { user: toUserDto(user) };
  sendSuccess(res, body);
}

async function removeAccount(req: Request, res: Response): Promise<void> {
  const { password } = req.body as DeleteAccountInput;
  await deleteAccount(authUser(req), password);
  clearSessionCookie(res, 'user');
  clearSessionCookie(res, 'admin');
  sendSuccess(res, { deleted: true });
}

export function createUsersRouter(limiters: RateLimiters): Router {
  const router = Router();
  router.use(requireDatabase, requireUser);
  router.patch('/me', limiters.account, validateBody(changeUsernameSchema), updateUsername);
  router.patch('/me/password', limiters.account, validateBody(changePasswordSchema), updatePassword);
  router.delete('/me', limiters.account, validateBody(deleteAccountSchema), removeAccount);
  return router;
}
