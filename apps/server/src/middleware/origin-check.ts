import type { NextFunction, Request, Response } from 'express';
import { isOriginAllowed } from '../config/cors.js';
import { ERROR_CODES } from '../shared/index.js';
import { sendFailure } from '../utils/api-response.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function requireTrustedOrigin(req: Request, res: Response, next: NextFunction): void {
  if (SAFE_METHODS.has(req.method)) {
    next();
    return;
  }
  const origin = req.get('origin');
  if (!origin || !isOriginAllowed(origin)) {
    sendFailure(res, 403, ERROR_CODES.ORIGIN_REJECTED, 'Request origin is not allowed');
    return;
  }
  next();
}
