'use client';

import { RefreshCw } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { routes } from '@/config/navigation.config';
import { loginUrl } from '@/lib/auth/redirects';
import { useAuth } from '@/providers/AuthProvider';
import type { UserDto } from '@/shared/user.types';

export function FullPageSpinner({ label }: { label: string }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-sm text-muted">
      <Spinner size="lg" className="text-secondary" />
      {label}
    </div>
  );
}

export function ServiceUnavailable({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="mx-auto max-w-md py-16">
      <Alert tone="warning" title="Accounts are temporarily unavailable">
        <p>We could not reach the server. Your chats still work as a guest.</p>
        <Button variant="secondary" size="sm" className="mt-3" onClick={onRetry} leftIcon={<RefreshCw className="h-4 w-4" />}>
          Try again
        </Button>
      </Alert>
    </div>
  );
}

export function RequireUser({ children }: { children: (user: UserDto) => ReactNode }) {
  const { status, user, refresh, signedOutByUser } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status === 'guest') {
      router.replace(signedOutByUser ? routes.home : loginUrl(routes.login, pathname));
    }
  }, [pathname, router, signedOutByUser, status]);

  if (status === 'authenticated' && user) {
    return <>{children(user)}</>;
  }
  if (status === 'unavailable') {
    return <ServiceUnavailable onRetry={refresh} />;
  }
  return <FullPageSpinner label={status === 'guest' ? 'Redirecting…' : 'Checking your session…'} />;
}
