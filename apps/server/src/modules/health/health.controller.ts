import type { Request, Response } from 'express';
import type { HealthResponse } from '../../shared/index.js';
import { getDatabaseStatus } from '../../db/mongoose.js';
import { sendSuccess } from '../../utils/api-response.js';

export function getHealth(_req: Request, res: Response): void {
  const body: HealthResponse = {
    status: 'ok',
    uptimeSeconds: Math.round(process.uptime()),
    database: getDatabaseStatus(),
    serverTime: new Date().toISOString(),
  };
  res.setHeader('Cache-Control', 'no-store');
  sendSuccess(res, body);
}
