'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createAdminSocket } from '@/lib/socket/create-admin-socket';
import type { LiveSnapshot, ReportRecord } from '@/shared';
import { useAdminSession } from './AdminSessionProvider';

export type AdminLiveConnection = 'connecting' | 'live' | 'offline';

interface AdminLiveValue {
  snapshot: LiveSnapshot | null;
  connection: AdminLiveConnection;
  subscribeReports: (listener: (report: ReportRecord) => void) => () => void;
}

const AdminLiveContext = createContext<AdminLiveValue | null>(null);

export function AdminLiveProvider({ children }: { children: ReactNode }) {
  const { status } = useAdminSession();
  const [snapshot, setSnapshot] = useState<LiveSnapshot | null>(null);
  const [connection, setConnection] = useState<AdminLiveConnection>('connecting');
  const reportListeners = useRef(new Set<(report: ReportRecord) => void>());

  useEffect(() => {
    if (status !== 'authenticated') {
      return;
    }
    const socket = createAdminSocket();
    socket.on('connect', () => setConnection('live'));
    socket.on('disconnect', () => setConnection(socket.active ? 'connecting' : 'offline'));
    socket.on('connect_error', () => setConnection(socket.active ? 'connecting' : 'offline'));
    socket.on('admin:snapshot', (next) => setSnapshot(next));
    socket.on('admin:report-new', (report) => {
      reportListeners.current.forEach((listener) => listener(report));
    });
    socket.connect();
    return () => {
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [status]);

  const subscribeReports = useCallback((listener: (report: ReportRecord) => void) => {
    reportListeners.current.add(listener);
    return () => {
      reportListeners.current.delete(listener);
    };
  }, []);

  const value = useMemo(() => ({ snapshot, connection, subscribeReports }), [snapshot, connection, subscribeReports]);
  return <AdminLiveContext.Provider value={value}>{children}</AdminLiveContext.Provider>;
}

export function useAdminLive(): AdminLiveValue {
  const context = useContext(AdminLiveContext);
  if (!context) {
    throw new Error('useAdminLive must be used inside AdminLiveProvider');
  }
  return context;
}
