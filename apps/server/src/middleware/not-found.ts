import type { Request, Response } from 'express';
import { ERROR_CODES } from '../shared/index.js';
import { sendFailure } from '../utils/api-response.js';

export function notFoundHandler(_req: Request, res: Response): void {
  sendFailure(res, 404, ERROR_CODES.NOT_FOUND, 'Resource not found');
}
