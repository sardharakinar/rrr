'use client';

import { MessageSquare, Unplug, Video } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { CountryLabel } from '@/components/ui/CountryFlag';
import { EmptyState } from '@/components/ui/EmptyState';
import { Skeleton } from '@/components/ui/Skeleton';
import { useNow } from '@/hooks/useNow';
import { formatDuration, secondsSince } from '@/lib/utils/format';
import type { LiveConnection } from '@/shared/admin.types';

export function ConnectionsTable({ connections, limit }: { connections: LiveConnection[] | null; limit?: number }) {
  const now = useNow(1000, connections !== null);
  const rows = connections ? [...connections].sort((a, b) => a.startedAt.localeCompare(b.startedAt)) : null;
  const visible = rows && limit ? rows.slice(0, limit) : rows;

  if (visible === null) {
    return (
      <div className="space-y-3 p-5">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-10" />
        ))}
      </div>
    );
  }

  if (visible.length === 0) {
    return <EmptyState icon={Unplug} title="No live connections" description="Active chats will appear here in real time." />;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[560px] text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted">
            <th scope="col" className="px-5 py-3 font-medium">User 1</th>
            <th scope="col" className="px-5 py-3 font-medium">User 2</th>
            <th scope="col" className="px-5 py-3 font-medium">Chat type</th>
            <th scope="col" className="px-5 py-3 text-right font-medium">Duration</th>
          </tr>
        </thead>
        <tbody>
          {visible.map((connection) => (
            <tr key={connection.matchId} className="border-b border-border/60 transition-colors last:border-0 hover:bg-card-hover/50">
              <td className="px-5 py-3">
                <CountryLabel code={connection.userA.country} />
              </td>
              <td className="px-5 py-3">
                <CountryLabel code={connection.userB.country} />
              </td>
              <td className="px-5 py-3">
                {connection.mode === 'video' ? (
                  <span className="inline-flex flex-wrap gap-1.5">
                    <Badge tone="accent">
                      <Video className="h-3 w-3" aria-hidden="true" /> Video
                    </Badge>
                    {connection.relayed && <Badge tone="warning">via TURN</Badge>}
                  </span>
                ) : (
                  <Badge tone="primary">
                    <MessageSquare className="h-3 w-3" aria-hidden="true" /> Text
                  </Badge>
                )}
              </td>
              <td className="px-5 py-3 text-right font-mono tabular-nums">
                {formatDuration(secondsSince(connection.startedAt, now))}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
