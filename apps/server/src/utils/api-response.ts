import type { Response } from 'express';
import type { ApiFailure, ApiSuccess, ErrorCode } from '../shared/index.js';

export function sendSuccess<T>(res: Response, data: T, statusCode = 200): void {
  const body: ApiSuccess<T> = { ok: true, data };
  res.status(statusCode).json(body);
}

export function sendFailure(
  res: Response,
  statusCode: number,
  code: ErrorCode,
  message: string,
  fields?: Record<string, string>,
): void {
  const body: ApiFailure = { ok: false, error: { code, message, ...(fields ? { fields } : {}) } };
  res.status(statusCode).json(body);
}
