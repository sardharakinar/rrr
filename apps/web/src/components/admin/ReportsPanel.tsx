'use client';

import { Check, Clock, FlagOff, MessageSquare, RefreshCw, RotateCcw, Video, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Alert } from '@/components/ui/Alert';
import { Badge, type BadgeTone } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { CountryLabel } from '@/components/ui/CountryFlag';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { Tabs } from '@/components/ui/Tabs';
import { adminApi } from '@/lib/api/admin.api';
import { ApiClientError } from '@/lib/api/client';
import { formatDateTime } from '@/lib/utils/format';
import { useAdminLive } from '@/providers/AdminLiveProvider';
import { useToast } from '@/providers/ToastProvider';
import { REPORT_REASON_LABELS, type ReportRecord, type ReportStatus } from '@/shared';

const statusTone: Record<ReportStatus, BadgeTone> = {
  open: 'warning',
  reviewed: 'success',
  dismissed: 'neutral',
};

type LoadState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready' };

const EMPTY_COUNTS: Record<ReportStatus, number> = { open: 0, reviewed: 0, dismissed: 0 };

export function ReportsPanel() {
  const { notify } = useToast();
  const { subscribeReports } = useAdminLive();
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [counts, setCounts] = useState<Record<ReportStatus, number>>(EMPTY_COUNTS);
  const [load, setLoad] = useState<LoadState>({ status: 'loading' });
  const [filter, setFilter] = useState<ReportStatus>('open');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    adminApi
      .listReports(controller.signal)
      .then((data) => {
        setReports(data.reports);
        setCounts(data.counts);
        setLoad({ status: 'ready' });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setLoad({ status: 'error', message: error instanceof ApiClientError ? error.message : 'Could not load reports.' });
        }
      });
    return () => controller.abort();
  }, [attempt]);

  useEffect(
    () =>
      subscribeReports((report) => {
        setReports((current) => (current.some((existing) => existing.id === report.id) ? current : [report, ...current]));
        setCounts((current) => ({ ...current, [report.status]: current[report.status] + 1 }));
        notify({ tone: 'warning', title: 'New report received', description: REPORT_REASON_LABELS[report.reason] });
      }),
    [notify, subscribeReports],
  );

  const retry = useCallback(() => {
    setLoad({ status: 'loading' });
    setAttempt((value) => value + 1);
  }, []);

  const updateStatus = async (report: ReportRecord, status: ReportStatus) => {
    setBusyId(report.id);
    try {
      const { report: updated } = await adminApi.updateReport(report.id, status);
      setReports((current) => current.map((existing) => (existing.id === updated.id ? updated : existing)));
      setCounts((current) => ({ ...current, [report.status]: current[report.status] - 1, [status]: current[status] + 1 }));
      notify({
        tone: 'success',
        title: status === 'reviewed' ? 'Marked as reviewed' : status === 'dismissed' ? 'Report dismissed' : 'Report reopened',
      });
    } catch (error) {
      notify({ tone: 'danger', title: 'Could not update report', description: error instanceof Error ? error.message : undefined });
      if (error instanceof ApiClientError && error.status === 404) {
        retry();
      }
    } finally {
      setBusyId(null);
    }
  };

  const visible = reports.filter((report) => report.status === filter);

  return (
    <div className="space-y-4">
      <Alert tone="warning" title="Reports are temporary">
        Reports are kept in server memory only, expire after 24 hours and are lost when the server restarts. Blocking and
        banning are intentionally not available.
      </Alert>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          label="Filter reports by status"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'open', label: 'Open', count: counts.open },
            { value: 'reviewed', label: 'Reviewed', count: counts.reviewed },
            { value: 'dismissed', label: 'Dismissed', count: counts.dismissed },
          ]}
        />
        <Button variant="ghost" size="sm" onClick={retry} leftIcon={<RefreshCw className="h-4 w-4" />}>
          Refresh
        </Button>
      </div>

      {load.status === 'loading' ? (
        <div className="space-y-3">
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-28" />
          ))}
        </div>
      ) : load.status === 'error' ? (
        <Alert tone="danger" title="Could not load reports">
          <div className="flex flex-wrap items-center gap-3">
            <span>{load.message}</span>
            <Button variant="secondary" size="sm" onClick={retry} leftIcon={<RefreshCw className="h-4 w-4" />}>
              Try again
            </Button>
          </div>
        </Alert>
      ) : visible.length === 0 ? (
        <Card>
          <EmptyState icon={FlagOff} title={`No ${filter} reports`} description="Nothing needs your attention here right now." />
        </Card>
      ) : (
        <ul className="space-y-3">
          {visible.map((report) => (
            <li key={report.id}>
              <Card className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold">{REPORT_REASON_LABELS[report.reason]}</h3>
                      <Badge tone={statusTone[report.status]}>{report.status}</Badge>
                      <Badge tone={report.mode === 'video' ? 'accent' : 'primary'}>
                        {report.mode === 'video' ? <Video className="h-3 w-3" /> : <MessageSquare className="h-3 w-3" />}
                        {report.mode}
                      </Badge>
                    </div>
                    <p className="inline-flex items-center gap-1.5 text-xs text-muted">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      {formatDateTime(report.createdAt)} · ID {report.id}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {report.status === 'open' ? (
                      <>
                        <Button
                          size="sm"
                          variant="success"
                          loading={busyId === report.id}
                          leftIcon={<Check className="h-4 w-4" />}
                          onClick={() => void updateStatus(report, 'reviewed')}
                        >
                          Mark reviewed
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={busyId === report.id}
                          leftIcon={<X className="h-4 w-4" />}
                          onClick={() => void updateStatus(report, 'dismissed')}
                        >
                          Dismiss
                        </Button>
                      </>
                    ) : (
                      <Button
                        size="sm"
                        variant="ghost"
                        loading={busyId === report.id}
                        leftIcon={<RotateCcw className="h-4 w-4" />}
                        onClick={() => void updateStatus(report, 'open')}
                      >
                        Reopen
                      </Button>
                    )}
                  </div>
                </div>

                {report.details && (
                  <blockquote className="rounded-xl border-l-2 border-primary bg-background/50 px-4 py-2.5 text-sm text-muted">
                    {report.details}
                  </blockquote>
                )}

                <dl className="grid gap-3 text-sm sm:grid-cols-2">
                  <div className="rounded-xl border border-border bg-background/40 p-3">
                    <dt className="text-xs uppercase tracking-wide text-muted">Reported</dt>
                    <dd className="mt-1.5 flex flex-wrap items-center gap-2">
                      <CountryLabel code={report.reported.country} />
                      <Badge>{report.reported.identityType}</Badge>
                      <span className="font-mono text-xs text-muted">session {report.reported.sessionRef}</span>
                    </dd>
                  </div>
                  <div className="rounded-xl border border-border bg-background/40 p-3">
                    <dt className="text-xs uppercase tracking-wide text-muted">Reporter</dt>
                    <dd className="mt-1.5 flex flex-wrap items-center gap-2">
                      <CountryLabel code={report.reporter.country} />
                      <Badge>{report.reporter.identityType}</Badge>
                    </dd>
                  </div>
                </dl>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
