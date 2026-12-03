'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { prefetchFor, type NavItem } from '@/config/navigation.config';
import { cn } from '@/lib/utils/cn';

export function useIsActive(href: string, exact = false): boolean {
  const pathname = usePathname();
  return exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

export function NavLink({
  item,
  exact = false,
  variant = 'top',
  onNavigate,
}: {
  item: NavItem;
  exact?: boolean;
  variant?: 'top' | 'side' | 'mobile';
  onNavigate?: () => void;
}) {
  const active = useIsActive(item.href, exact);
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      prefetch={prefetchFor(item.href)}
      onClick={onNavigate}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'inline-flex items-center gap-2 rounded-lg text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent',
        variant === 'top' && 'px-3 py-2',
        variant === 'side' && 'w-full px-3 py-2.5',
        variant === 'mobile' && 'w-full px-4 py-3 text-base',
        active ? 'bg-primary/15 text-foreground' : 'text-muted hover:bg-card hover:text-foreground',
      )}
    >
      {Icon && <Icon className={cn('h-4 w-4', active && 'text-secondary')} aria-hidden="true" />}
      {item.label}
    </Link>
  );
}
