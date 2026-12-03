'use client';

import { LogOut } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { ButtonLink } from '@/components/ui/ButtonLink';
import { Skeleton } from '@/components/ui/Skeleton';
import { routes } from '@/config/navigation.config';
import { cn } from '@/lib/utils/cn';
import { useAuth } from '@/providers/AuthProvider';
import { useToast } from '@/providers/ToastProvider';

export function AuthNav({ layout, onNavigate }: { layout: 'desktop' | 'mobile'; onNavigate?: () => void }) {
  const { status, user, logout } = useAuth();
  const { notify } = useToast();
  const [busy, setBusy] = useState(false);

  const handleLogout = async () => {
    setBusy(true);
    try {
      await logout();
      notify({ tone: 'success', title: 'Logged out' });
      onNavigate?.();
    } catch {
      notify({ tone: 'danger', title: 'Could not log out', description: 'Please try again.' });
    } finally {
      setBusy(false);
    }
  };

  const wrapper = layout === 'desktop' ? 'flex items-center gap-2' : 'mt-4 grid grid-cols-2 gap-3';

  if (status === 'loading') {
    return (
      <div className={wrapper} aria-hidden="true">
        <Skeleton className="h-9 w-20" />
        <Skeleton className="h-9 w-20" />
      </div>
    );
  }

  if (status === 'authenticated' && user) {
    return (
      <div className={wrapper}>
        <Link
          href={routes.profile}
          onClick={onNavigate}
          className={cn(
            'inline-flex items-center gap-2 rounded-lg px-3 text-sm font-medium text-muted transition-colors hover:bg-card hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent',
            layout === 'desktop' ? 'h-9' : 'h-11 justify-center border border-border',
          )}
        >
          <span className="grid h-6 w-6 place-items-center rounded-md bg-linear-to-br from-primary to-accent text-xs font-bold uppercase text-foreground">
            {user.username.charAt(0)}
          </span>
          <span className="max-w-32 truncate">{user.username}</span>
        </Link>
        <Button
          variant={layout === 'desktop' ? 'ghost' : 'secondary'}
          size={layout === 'desktop' ? 'sm' : 'md'}
          loading={busy}
          onClick={() => void handleLogout()}
          leftIcon={<LogOut className="h-4 w-4" />}
        >
          Log out
        </Button>
      </div>
    );
  }

  return (
    <div className={wrapper}>
      <ButtonLink href={routes.login} variant={layout === 'desktop' ? 'ghost' : 'secondary'} size={layout === 'desktop' ? 'sm' : 'md'} onClick={onNavigate}>
        Log in
      </ButtonLink>
      <ButtonLink href={routes.register} size={layout === 'desktop' ? 'sm' : 'md'} onClick={onNavigate}>
        Sign up
      </ButtonLink>
    </div>
  );
}
