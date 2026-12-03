'use client';

import { Clock } from 'lucide-react';
import { CountryFlag } from '@/components/ui/CountryFlag';
import { StatusDot, type StatusDotTone } from '@/components/ui/StatusDot';
import { useNow } from '@/hooks/useNow';
import type { ChatSessionState, ChatStatus } from '@/lib/chat/chat-session.types';
import { countryName } from '@/lib/geo/countries';
import { formatDuration, secondsSince } from '@/lib/utils/format';
import { cn } from '@/lib/utils/cn';

const statusConfig: Record<ChatStatus, { label: string; tone: StatusDotTone; pulse: boolean }> = {
  idle: { label: 'Ready to chat', tone: 'muted', pulse: false },
  searching: { label: 'Looking for a stranger…', tone: 'warning', pulse: true },
  connected: { label: 'Connected', tone: 'success', pulse: true },
  ended: { label: 'Chat ended', tone: 'danger', pulse: false },
};

export function ChatDuration({ startedAt, endedAt }: { startedAt: number | null; endedAt: number | null }) {
  const now = useNow(1000, startedAt !== null && endedAt === null);
  if (startedAt === null) {
    return null;
  }
  const end = endedAt ?? now;
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-sm tabular-nums" aria-label="Chat duration">
      <Clock className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
      {end === 0 ? '00:00' : formatDuration(secondsSince(startedAt, end))}
    </span>
  );
}

export function ChatStatusBar({
  session,
  className,
}: {
  session: Pick<ChatSessionState, 'status' | 'partner' | 'startedAt' | 'endedAt'>;
  className?: string;
}) {
  const config = statusConfig[session.status];
  const showPartner = session.partner && (session.status === 'connected' || session.status === 'ended');

  return (
    <div
      className={cn('flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm', className)}
      role="status"
      aria-live="polite"
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <StatusDot tone={config.tone} pulse={config.pulse} />
        <span className="font-medium">{config.label}</span>
        {showPartner && session.partner && (
          <span className="inline-flex min-w-0 items-center gap-1.5 text-muted">
            · <CountryFlag code={session.partner.country} size="sm" />
            <span className="truncate">{countryName(session.partner.country)}</span>
          </span>
        )}
      </div>
      {(session.status === 'connected' || session.status === 'ended') && (
        <ChatDuration startedAt={session.startedAt} endedAt={session.endedAt} />
      )}
    </div>
  );
}
