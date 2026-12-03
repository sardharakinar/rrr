'use client';

import { usePathname, useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { routes } from '@/config/navigation.config';
import { adminAuthApi } from '@/lib/api/auth.api';
import { isUnauthorized } from '@/lib/api/client';
import { loginUrl } from '@/lib/auth/redirects';
import type { UserDto } from '@/shared/user.types';

export type AdminSessionStatus = 'loading' | 'authenticated' | 'unauthenticated' | 'unavailable';

interface AdminSessionValue {
  status: AdminSessionStatus;
  admin: UserDto | null;
  logout: () => Promise<void>;
  retry: () => void;
}

const AdminSessionContext = createContext<AdminSessionValue | null>(null);

export function AdminSessionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [admin, setAdmin] = useState<UserDto | null>(null);
  const [status, setStatus] = useState<AdminSessionStatus>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    adminAuthApi
      .me(controller.signal)
      .then((current) => {
        setAdmin(current);
        setStatus('authenticated');
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) {
          return;
        }
        setAdmin(null);
        if (isUnauthorized(error)) {
          setStatus('unauthenticated');
          router.replace(loginUrl(routes.adminLogin, pathname));
          return;
        }
        setStatus('unavailable');
      });
    return () => controller.abort();
  }, [attempt, pathname, router]);

  const logout = useCallback(async () => {
    try {
      await adminAuthApi.logout();
    } finally {
      setAdmin(null);
      setStatus('unauthenticated');
      router.replace(routes.adminLogin);
    }
  }, [router]);

  const retry = useCallback(() => {
    setStatus('loading');
    setAttempt((value) => value + 1);
  }, []);

  const value = useMemo(() => ({ status, admin, logout, retry }), [status, admin, logout, retry]);

  return <AdminSessionContext.Provider value={value}>{children}</AdminSessionContext.Provider>;
}

export function useAdminSession(): AdminSessionValue {
  const context = useContext(AdminSessionContext);
  if (!context) {
    throw new Error('useAdminSession must be used inside AdminSessionProvider');
  }
  return context;
}
