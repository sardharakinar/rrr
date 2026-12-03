import { MessagesSquare } from 'lucide-react';
import Link from 'next/link';
import { appConfig } from '@/config/app.config';
import { routes } from '@/config/navigation.config';
import { cn } from '@/lib/utils/cn';

export function Logo({ href = routes.home, compact = false }: { href?: string; compact?: boolean }) {
  return (
    <Link
      href={href}
      className="group inline-flex items-center gap-2.5 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
      aria-label={`${appConfig.name} home`}
    >
      <span className="grid h-9 w-9 place-items-center rounded-xl bg-linear-to-br from-primary to-accent shadow-lg shadow-primary/30 transition-transform duration-200 group-hover:scale-105">
        <MessagesSquare className="h-5 w-5 text-foreground" aria-hidden="true" />
      </span>
      <span className={cn('text-lg font-bold tracking-tight', compact && 'hidden sm:inline')}>{appConfig.name}</span>
    </Link>
  );
}
