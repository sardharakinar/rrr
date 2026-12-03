import { z } from 'zod';

export const REPORT_STATUSES = ['open', 'reviewed', 'dismissed'] as const;

export const reportListQuerySchema = z.object({
  status: z.enum(REPORT_STATUSES).optional(),
});

export const reportStatusUpdateSchema = z.object({
  status: z.enum(REPORT_STATUSES),
});

export const reportIdParamSchema = z.object({
  id: z.string().regex(/^rpt-[a-f0-9]{12}$/),
});
