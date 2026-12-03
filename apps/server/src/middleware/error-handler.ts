import type { NextFunction, Request, Response } from 'express';
import { ERROR_CODES } from '../shared/index.js';
import { AppError } from '../utils/app-error.js';
import { sendFailure } from '../utils/api-response.js';
import { logger } from '../utils/logger.js';

interface BodyParserError {
  type: string;
  status: number;
}

function isBodyParserError(error: unknown): error is BodyParserError {
  return (
    typeof error === 'object' &&
    error !== null &&
    'type' in error &&
    'status' in error &&
    typeof (error as { type: unknown }).type === 'string'
  );
}

export function errorHandler(error: unknown, req: Request, res: Response, _next: NextFunction): void {
  if (res.headersSent) {
    return;
  }

  if (error instanceof AppError) {
    sendFailure(res, error.statusCode, error.code, error.message, error.fields);
    return;
  }

  if (isBodyParserError(error)) {
    if (error.type === 'entity.too.large') {
      sendFailure(res, 413, ERROR_CODES.PAYLOAD_TOO_LARGE, 'Request body is too large');
      return;
    }
    if (error.type === 'entity.parse.failed') {
      sendFailure(res, 400, ERROR_CODES.BAD_REQUEST, 'Malformed JSON body');
      return;
    }
  }

  logger.error({ err: error, method: req.method, path: req.path }, 'Unhandled request error');
  sendFailure(res, 500, ERROR_CODES.INTERNAL_ERROR, 'Something went wrong');
}
