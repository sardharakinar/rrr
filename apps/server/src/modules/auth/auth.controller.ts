import type { Request, Response } from 'express';
import { authUser, readSessionCookie, resolveSessionUser } from '../../middleware/require-auth.js';
import { toUserDto, type UserDocument } from '../../models/user.model.js';
import type { AuthUserResponse, GuestTokenResponse, LoginInput, RegisterInput, SessionResponse } from '../../shared/index.js';
import { sendSuccess } from '../../utils/api-response.js';
import { clearSessionCookie, setSessionCookie } from '../../utils/cookies.js';
import { signGuestToken, signSessionToken, type SessionKind } from '../../utils/tokens.js';
import { authenticate, registerUser } from './auth.service.js';

export function issueSession(res: Response, kind: SessionKind, user: UserDocument): void {
  const token = signSessionToken(kind, { sub: user._id.toString(), role: user.role, tv: user.tokenVersion });
  setSessionCookie(res, kind, token);
}

function sendUser(res: Response, user: UserDocument, status = 200): void {
  const body: AuthUserResponse = { user: toUserDto(user) };
  sendSuccess(res, body, status);
}

export async function register(req: Request, res: Response): Promise<void> {
  const user = await registerUser(req.body as RegisterInput);
  issueSession(res, 'user', user);
  sendUser(res, user, 201);
}

export async function login(req: Request, res: Response): Promise<void> {
  const { email, password } = req.body as LoginInput;
  const user = await authenticate(email, password, { requireAdmin: false });
  issueSession(res, 'user', user);
  sendUser(res, user);
}

export function logout(_req: Request, res: Response): void {
  clearSessionCookie(res, 'user');
  sendSuccess(res, { loggedOut: true });
}

export function me(req: Request, res: Response): void {
  res.setHeader('Cache-Control', 'no-store');
  sendUser(res, authUser(req));
}

export async function session(req: Request, res: Response): Promise<void> {
  const token = readSessionCookie(req, 'user');
  const user = await resolveSessionUser('user', token);
  if (!user && token) {
    clearSessionCookie(res, 'user');
  }
  const body: SessionResponse = { user: user ? toUserDto(user) : null };
  res.setHeader('Cache-Control', 'no-store');
  sendSuccess(res, body);
}

export function issueGuestToken(_req: Request, res: Response): void {
  const { token, expiresAt } = signGuestToken();
  const body: GuestTokenResponse = { guestToken: token, expiresAt: expiresAt.toISOString() };
  res.setHeader('Cache-Control', 'no-store');
  sendSuccess(res, body, 201);
}

export async function adminLogin(req: Request, res: Response): Promise<void> {
  const { email, password } = req.body as LoginInput;
  const user = await authenticate(email, password, { requireAdmin: true });
  issueSession(res, 'admin', user);
  sendUser(res, user);
}

export function adminLogout(_req: Request, res: Response): void {
  clearSessionCookie(res, 'admin');
  sendSuccess(res, { loggedOut: true });
}
