import { randomUUID } from 'node:crypto';
import type { ReportReason, ReportRecord, ReportStatus } from '../../shared/index.js';
import type { ReportContext } from '../matchmaking/matchmaking.service.js';

export interface ReportStoreOptions {
  maxReports?: number;
  ttlMs?: number;
  perReporterLimit?: number;
  perReporterWindowMs?: number;
  now?: () => number;
}

export type AddReportResult =
  | { ok: true; report: ReportRecord }
  | { ok: false; reason: 'duplicate' | 'reporter_limit' };

export class ReportStore {
  private readonly reports = new Map<string, ReportRecord & { expiresAt: number; reporterKey: string }>();
  private readonly maxReports: number;
  private readonly ttlMs: number;
  private readonly perReporterLimit: number;
  private readonly perReporterWindowMs: number;
  private readonly now: () => number;
  private readonly listeners = new Set<(report: ReportRecord) => void>();

  constructor(options: ReportStoreOptions = {}) {
    this.maxReports = options.maxReports ?? 500;
    this.ttlMs = options.ttlMs ?? 24 * 60 * 60 * 1000;
    this.perReporterLimit = options.perReporterLimit ?? 5;
    this.perReporterWindowMs = options.perReporterWindowMs ?? 10 * 60 * 1000;
    this.now = options.now ?? Date.now;
  }

  add(context: ReportContext, reason: ReportReason, details: string | undefined): AddReportResult {
    this.prune();
    const now = this.now();
    const reporterKey = context.reporter.identityKey;
    let recentByReporter = 0;
    for (const report of this.reports.values()) {
      if (report.reporterKey !== reporterKey) {
        continue;
      }
      if (report.matchId === context.matchId) {
        return { ok: false, reason: 'duplicate' };
      }
      if (now - Date.parse(report.createdAt) < this.perReporterWindowMs) {
        recentByReporter += 1;
      }
    }
    if (recentByReporter >= this.perReporterLimit) {
      return { ok: false, reason: 'reporter_limit' };
    }

    const report: ReportRecord = {
      id: `rpt-${randomUUID().replace(/-/g, '').slice(0, 12)}`,
      createdAt: new Date(now).toISOString(),
      reason,
      ...(details ? { details } : {}),
      mode: context.mode,
      matchId: context.matchId,
      reporter: { identityType: context.reporter.identityType, country: context.reporter.country },
      reported: {
        identityType: context.reported.identityType,
        country: context.reported.country,
        sessionRef: context.reported.sessionRef,
      },
      status: 'open',
    };
    this.reports.set(report.id, { ...report, expiresAt: now + this.ttlMs, reporterKey });
    while (this.reports.size > this.maxReports) {
      const oldest = this.reports.keys().next().value;
      if (oldest === undefined) {
        break;
      }
      this.reports.delete(oldest);
    }
    for (const listener of this.listeners) {
      listener(report);
    }
    return { ok: true, report };
  }

  onAdd(listener: (report: ReportRecord) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  list(status?: ReportStatus): ReportRecord[] {
    this.prune();
    return [...this.reports.values()]
      .reverse()
      .filter((report) => status === undefined || report.status === status)
      .map(({ expiresAt: _expiresAt, reporterKey: _reporterKey, ...report }) => report);
  }

  counts(): Record<ReportStatus, number> {
    this.prune();
    const counts: Record<ReportStatus, number> = { open: 0, reviewed: 0, dismissed: 0 };
    for (const report of this.reports.values()) {
      counts[report.status] += 1;
    }
    return counts;
  }

  updateStatus(id: string, status: ReportStatus): ReportRecord | null {
    this.prune();
    const report = this.reports.get(id);
    if (!report) {
      return null;
    }
    report.status = status;
    const { expiresAt: _expiresAt, reporterKey: _reporterKey, ...publicReport } = report;
    return publicReport;
  }

  get size(): number {
    this.prune();
    return this.reports.size;
  }

  private prune(): void {
    const now = this.now();
    for (const [id, report] of this.reports) {
      if (report.expiresAt <= now) {
        this.reports.delete(id);
      }
    }
  }
}
