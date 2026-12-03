import type { NextFunction, Request, Response } from 'express';
import type { z } from 'zod';
import { ERROR_CODES } from '../shared/index.js';
import { AppError } from '../utils/app-error.js';

export function zodFieldErrors(error: z.ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path[0];
    if (typeof key === 'string' && fields[key] === undefined) {
      fields[key] = issue.message;
    }
  }
  return fields;
}

export function validateBody<Schema extends z.ZodType>(schema: Schema) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) {
      next(new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Please check the highlighted fields', zodFieldErrors(result.error)));
      return;
    }
    req.body = result.data;
    next();
  };
}
