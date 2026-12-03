import type { ReportListResponse, ReportStatus, ReportUpdateResponse } from '@/shared';
import { apiRequest } from './client';

export const adminApi = {
  listReports: (signal?: AbortSignal) => apiRequest<ReportListResponse>('/admin/reports', signal ? { signal } : {}),
  updateReport: (id: string, status: ReportStatus) =>
    apiRequest<ReportUpdateResponse>(`/admin/reports/${encodeURIComponent(id)}`, { method: 'PATCH', body: { status } }),
};
