import { Router, type NextFunction, type Request, type Response } from 'express';
import { requireAdmin } from '../../middleware/require-auth.js';
import { requireDatabase } from '../../middleware/require-database.js';
import { validateBody, zodFieldErrors } from '../../middleware/validate.js';
import type { RealtimeState } from '../../realtime/state.js';
import {
  ERROR_CODES,
  reportIdParamSchema,
  reportListQuerySchema,
  reportStatusUpdateSchema,
  type ReportListResponse,
  type ReportUpdateResponse,
} from '../../shared/index.js';
import { sendFailure, sendSuccess } from '../../utils/api-response.js';
import { AppError } from '../../utils/app-error.js';

export function createAdminRouter(getState: () => RealtimeState | null): Router {
  const router = Router();
  const guard = [requireDatabase, requireAdmin];

  const withState = (handler: (state: RealtimeState, req: Request, res: Response) => void) => (req: Request, res: Response) => {
    const state = getState();
    if (!state) {
      sendFailure(res, 503, ERROR_CODES.SERVICE_UNAVAILABLE, 'Live data is not available.');
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    handler(state, req, res);
  };

  router.get(
    '/live/snapshot',
    ...guard,
    withState((state, _req, res) => sendSuccess(res, state.live.snapshot())),
  );

  router.get(
    '/reports',
    ...guard,
    withState((state, req, res) => {
      const query = reportListQuerySchema.safeParse(req.query);
      if (!query.success) {
        throw new AppError(400, ERROR_CODES.VALIDATION_ERROR, 'Invalid filter', zodFieldErrors(query.error));
      }
      const body: ReportListResponse = { reports: state.reports.list(query.data.status), counts: state.reports.counts() };
      sendSuccess(res, body);
    }),
  );

  router.patch(
    '/reports/:id',
    ...guard,
    (req: Request, _res: Response, next: NextFunction) => {
      const params = reportIdParamSchema.safeParse(req.params);
      next(params.success ? undefined : new AppError(404, ERROR_CODES.NOT_FOUND, 'Report not found'));
    },
    validateBody(reportStatusUpdateSchema),
    withState((state, req, res) => {
      const { status } = req.body as { status: 'open' | 'reviewed' | 'dismissed' };
      const report = state.reports.updateStatus(String(req.params.id), status);
      if (!report) {
        sendFailure(res, 404, ERROR_CODES.NOT_FOUND, 'Report not found. It may have expired.');
        return;
      }
      const body: ReportUpdateResponse = { report };
      sendSuccess(res, body);
    }),
  );

  return router;
}
