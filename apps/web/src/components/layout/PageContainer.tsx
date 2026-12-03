import type { ReactNode } from 'react';
import { cn } from '@/lib/utils/cn';

export function PageContainer({
  children,
  className,
  size = 'lg',
}: {
  children: ReactNode;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  return (
    <div
      className={cn(
        'mx-auto w-full px-4 sm:px-6',
        size === 'sm' && 'max-w-md',
        size === 'md' && 'max-w-3xl',
        size === 'lg' && 'max-w-6xl',
        className,
      )}
    >
      {children}
    </div>
  );
}
