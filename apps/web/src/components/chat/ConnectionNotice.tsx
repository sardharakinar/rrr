'use client';

import { RefreshCw, WifiOff } from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import type { ConnectionState } from '@/hooks/useChatSession';

export function ConnectionNotice({ connection, onRetry }: { connection: ConnectionState; onRetry: () => void }) {
  if (connection === 'connected') {
    return null;
  }
  if (connection === 'unavailable') {
    return (
      <Alert tone="danger" title="Can't reach the chat server">
        <div className="flex flex-wrap items-center gap-3">
          <span>Check your connection and try again.</span>
          <Button variant="secondary" size="sm" onClick={onRetry} leftIcon={<RefreshCw className="h-4 w-4" />}>
            Retry
          </Button>
        </div>
      </Alert>
    );
  }
  return (
    <div role="status" className="flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-sm text-muted">
      {connection === 'reconnecting' ? <WifiOff className="h-4 w-4 text-warning" aria-hidden="true" /> : <Spinner size="sm" />}
      {connection === 'reconnecting' ? 'Connection lost. Reconnecting…' : 'Connecting to the chat server…'}
    </div>
  );
}
