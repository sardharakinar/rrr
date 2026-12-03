import type { NextFunction, Request, Response } from 'express';
import { isDatabaseReady } from '../db/mongoose.js';
import { ERROR_CODES } from '../shared/index.js';
import { sendFailure } from '../utils/api-response.js';

export function requireDatabase(_req: Request, res: Response, next: NextFunction): void {
  if (!isDatabaseReady()) {
    res.setHeader('Retry-After', '5');
    sendFailure(res, 503, ERROR_CODES.SERVICE_UNAVAILABLE, 'Accounts are temporarily unavailable. Please try again shortly.');
    return;
  }
  next();
}
