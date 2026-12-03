import { Card, CardHeader } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { StatusDot, type StatusDotTone } from '@/components/ui/StatusDot';
import type { LiveTotals } from '@/shared/admin.types';

export function UserStatusCard({ totals }: { totals: LiveTotals | null }) {
  const rows: Array<{ label: string; value: number | undefined; tone: StatusDotTone; hint: string }> = [
    { label: 'Searching', value: totals?.searching, tone: 'warning', hint: 'Waiting for a partner' },
    { label: 'Connected', value: totals?.chatting, tone: 'success', hint: 'Currently in a chat' },
    { label: 'Disconnected', value: totals?.recentlyDisconnected, tone: 'danger', hint: 'Left in the last 60 seconds' },
  ];

  return (
    <Card>
      <CardHeader title="User status" />
      <ul className="space-y-3">
        {rows.map((row) => (
          <li key={row.label} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background/40 px-4 py-3">
            <div className="flex items-center gap-3">
              <StatusDot tone={row.tone} pulse={row.label !== 'Disconnected'} />
              <div>
                <p className="text-sm font-medium">{row.label}</p>
                <p className="text-xs text-muted">{row.hint}</p>
              </div>
            </div>
            {totals === null ? (
              <Skeleton className="h-6 w-10" />
            ) : (
              <span className="text-lg font-semibold tabular-nums">{row.value}</span>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}
