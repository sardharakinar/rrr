import type { NextFunction, Request, Response } from 'express';
import { isValidObjectId } from 'mongoose';
import { UserModel, type UserDocument } from '../models/user.model.js';
import { ERROR_CODES } from '../shared/index.js';
import { sendFailure } from '../utils/api-response.js';
import { clearSessionCookie, sessionCookieName } from '../utils/cookies.js';
import { verifySessionToken, type SessionKind } from '../utils/tokens.js';

export function readSessionCookie(req: Request, kind: SessionKind): string | undefined {
  return readCookie(req, sessionCookieName(kind));
}

function readCookie(req: Request, name: string): string | undefined {
  const cookies: unknown = req.cookies;
  if (typeof cookies !== 'object' || cookies === null) {
    return undefined;
  }
  const value = (cookies as Record<string, unknown>)[name];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

export async function resolveSessionUser(kind: SessionKind, token: string | undefined): Promise<UserDocument | null> {
  if (!token) {
    return null;
  }
  const claims = verifySessionToken(kind, token);
  if (!claims || !isValidObjectId(claims.sub)) {
    return null;
  }
  const user = await UserModel.findById(claims.sub);
  if (!user || user.tokenVersion !== claims.tv) {
    return null;
  }
  if (kind === 'admin' && user.role !== 'admin') {
    return null;
  }
  return user;
}

function requireSession(kind: SessionKind) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const token = readCookie(req, sessionCookieName(kind));
    const user = await resolveSessionUser(kind, token);
    if (!user) {
      if (token) {
        clearSessionCookie(res, kind);
      }
      sendFailure(res, 401, ERROR_CODES.UNAUTHORIZED, kind === 'admin' ? 'Admin sign-in required' : 'Please log in');
      return;
    }
    req.authUser = user;
    next();
  };
}

export const requireUser = requireSession('user');
export const requireAdmin = requireSession('admin');

export function authUser(req: Request): UserDocument {
  if (!req.authUser) {
    throw new Error('authUser() called on a route without requireUser/requireAdmin');
  }
  return req.authUser;
}
