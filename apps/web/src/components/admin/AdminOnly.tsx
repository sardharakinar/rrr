'use client';

import type { ReactNode } from 'react';
import { FullPageSpinner, ServiceUnavailable } from '@/components/auth/RequireUser';
import { useAdminSession } from '@/providers/AdminSessionProvider';

export function AdminOnly({ children }: { children: ReactNode }) {
  const { status, retry } = useAdminSession();

  if (status === 'authenticated') {
    return <>{children}</>;
  }
  if (status === 'unavailable') {
    return <ServiceUnavailable onRetry={retry} />;
  }
  return <FullPageSpinner label={status === 'unauthenticated' ? 'Redirecting to admin sign in…' : 'Verifying admin access…'} />;
}
