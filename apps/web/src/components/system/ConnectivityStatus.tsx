'use client';

import { useCallback, useEffect, useState } from 'react';
import type { HealthResponse } from '@/shared';
import { appConfig } from '@/config/app.config';
import { apiRequest, ApiClientError } from '@/lib/api/client';
import { getGuestToken } from '@/lib/auth/guest-token';
import { createChatSocket, type ChatClientSocket } from '@/lib/socket/create-chat-socket';

type CheckState =
  | { status: 'loading' }
  | { status: 'success'; detail: string }
  | { status: 'warning'; detail: string }
  | { status: 'error'; detail: string };

const statusStyles: Record<CheckState['status'], { dot: string; label: string }> = {
  loading: { dot: 'bg-muted animate-pulse', label: 'Checking…' },
  success: { dot: 'bg-success', label: 'Connected' },
  warning: { dot: 'bg-warning', label: 'Degraded' },
  error: { dot: 'bg-danger', label: 'Failed' },
};

function StatusRow({ title, state }: { title: string; state: CheckState }) {
  const style = statusStyles[state.status];
  return (
    <li className="flex items-start gap-3 rounded-xl border border-border bg-background/40 p-4">
      <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${style.dot}`} aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-sm font-semibold">
          {title} <span className="font-normal text-muted">— {style.label}</span>
        </p>
        {state.status !== 'loading' && <p className="mt-1 break-words text-sm text-muted">{state.detail}</p>}
      </div>
    </li>
  );
}

export function ConnectivityStatus() {
  const [api, setApi] = useState<CheckState>({ status: 'loading' });
  const [database, setDatabase] = useState<CheckState>({ status: 'loading' });
  const [socket, setSocket] = useState<CheckState>({ status: 'loading' });
  const [runId, setRunId] = useState(0);

  const retry = useCallback(() => {
    setApi({ status: 'loading' });
    setDatabase({ status: 'loading' });
    setSocket({ status: 'loading' });
    setRunId((value) => value + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    apiRequest<HealthResponse>('/health', { signal: controller.signal })
      .then((health) => {
        setApi({ status: 'success', detail: `API is up (uptime ${health.uptimeSeconds}s).` });
        setDatabase(
          health.database === 'connected'
            ? { status: 'success', detail: 'MongoDB is connected.' }
            : { status: 'warning', detail: `MongoDB is ${health.database}. Accounts and logins are unavailable until it connects.` },
        );
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        const detail = error instanceof ApiClientError ? error.message : 'Unknown error.';
        setApi({ status: 'error', detail });
        setDatabase({ status: 'error', detail: 'Unknown, because the API is unreachable.' });
      });

    let client: ChatClientSocket | null = null;
    let cancelled = false;
    getGuestToken()
      .then((guestToken) => {
        if (cancelled) {
          return;
        }
        const socket = createChatSocket({ guestToken });
        client = socket;
        socket.on('connect', () => {
          socket
            .timeout(appConfig.socket.ackTimeoutMs)
            .emitWithAck('system:ping')
            .then((response) => {
              setSocket(
                response.ok
                  ? { status: 'success', detail: `Socket.IO round trip OK via ${socket.io.engine.transport.name}.` }
                  : { status: 'error', detail: response.error.message },
              );
            })
            .catch(() => setSocket({ status: 'error', detail: 'Socket connected but ping timed out.' }));
        });
        socket.on('connect_error', (error) => {
          setSocket({ status: 'error', detail: `Unable to connect: ${error.message}` });
        });
        socket.connect();
      })
      .catch(() => {
        if (!cancelled) {
          setSocket({ status: 'error', detail: 'Could not get a guest session from the API.' });
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
      if (client) {
        client.removeAllListeners();
        client.disconnect();
      }
    };
  }, [runId]);

  return (
    <section className="w-full max-w-lg rounded-2xl border border-border bg-card p-6 shadow-lg shadow-primary/10">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-lg font-semibold">System connectivity</h2>
        <button
          type="button"
          onClick={retry}
          className="rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          Re-check
        </button>
      </div>
      <ul className="mt-4 space-y-3">
        <StatusRow title="REST API" state={api} />
        <StatusRow title="Database" state={database} />
        <StatusRow title="Socket.IO" state={socket} />
      </ul>
    </section>
  );
}
