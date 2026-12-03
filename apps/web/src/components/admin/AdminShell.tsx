'use client';

import { LogOut } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { NavLink } from '@/components/layout/NavLink';
import { Button } from '@/components/ui/Button';
import { Logo } from '@/components/ui/Logo';
import { StatusDot } from '@/components/ui/StatusDot';
import { adminNav, routes } from '@/config/navigation.config';
import { useAdminLive } from '@/providers/AdminLiveProvider';
import { useAdminSession } from '@/providers/AdminSessionProvider';

export function AdminShell({ children }: { children: ReactNode }) {
  const { admin, logout } = useAdminSession();
  const { connection } = useAdminLive();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = () => {
    setLoggingOut(true);
    void logout();
  };

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[240px_minmax(0,1fr)]">
      <aside className="hidden border-r border-border bg-card/40 lg:flex lg:flex-col">
        <div className="flex h-16 items-center px-5">
          <Logo href={routes.adminOverview} />
        </div>
        <p className="px-5 pb-2 pt-4 text-xs font-medium uppercase tracking-wider text-muted">Admin</p>
        <nav aria-label="Admin" className="flex flex-col gap-1 px-3">
          {adminNav.map((item) => (
            <NavLink key={item.href} item={item} variant="side" exact={item.href === routes.adminOverview} />
          ))}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="sticky top-0 z-30 border-b border-border bg-background/85 backdrop-blur-lg">
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
            <div className="lg:hidden">
              <Logo href={routes.adminOverview} compact />
            </div>
            <div className="hidden items-center gap-2 text-sm lg:flex" role="status">
              {connection === 'live' ? (
                <>
                  <StatusDot tone="success" pulse />
                  <span className="font-medium">Live</span>
                  <span className="text-muted">· updates every 2 seconds</span>
                </>
              ) : connection === 'connecting' ? (
                <>
                  <StatusDot tone="warning" pulse />
                  <span className="font-medium">Connecting…</span>
                </>
              ) : (
                <>
                  <StatusDot tone="danger" />
                  <span className="font-medium">Offline</span>
                  <span className="text-muted">· live data paused</span>
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              {admin && (
                <>
                  <span className="hidden text-sm text-muted md:inline">{admin.username}</span>
                  <Button variant="ghost" size="sm" loading={loggingOut} onClick={handleLogout} leftIcon={<LogOut className="h-4 w-4" />}>
                    <span className="hidden sm:inline">Log out</span>
                  </Button>
                </>
              )}
            </div>
          </div>
          <nav aria-label="Admin mobile" className="flex gap-1 overflow-x-auto px-3 pb-2 lg:hidden">
            {adminNav.map((item) => (
              <NavLink key={item.href} item={item} exact={item.href === routes.adminOverview} />
            ))}
          </nav>
        </header>
        <main className="flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}

export function AdminPageHeader({ title, description }: { title: string; description: string }) {
  return (
    <div className="mb-6">
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="mt-1 text-sm text-muted">{description}</p>
    </div>
  );
}
