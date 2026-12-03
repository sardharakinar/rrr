import type { ReactNode } from 'react';
import { Card } from '@/components/ui/Card';

export function AuthCard({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="relative flex justify-center px-4 py-14 sm:py-20">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-10 h-64 w-64 rounded-full bg-primary/20 blur-3xl"
      />
      <Card className="relative w-full max-w-md shadow-2xl shadow-primary/10">
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="mt-1.5 text-sm text-muted">{subtitle}</p>
        <div className="mt-7">{children}</div>
        {footer && <div className="mt-6 border-t border-border pt-5 text-center text-sm text-muted">{footer}</div>}
      </Card>
    </div>
  );
}
