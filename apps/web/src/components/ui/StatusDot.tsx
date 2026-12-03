import { cn } from '@/lib/utils/cn';

export type StatusDotTone = 'success' | 'warning' | 'danger' | 'muted' | 'accent';

const tones: Record<StatusDotTone, string> = {
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  muted: 'bg-muted',
  accent: 'bg-accent',
};

export function StatusDot({ tone, pulse = false }: { tone: StatusDotTone; pulse?: boolean }) {
  return (
    <span className="relative inline-flex h-2.5 w-2.5 shrink-0" aria-hidden="true">
      {pulse && <span className={cn('absolute inline-flex h-full w-full animate-ping rounded-full opacity-60', tones[tone])} />}
      <span className={cn('relative inline-flex h-2.5 w-2.5 rounded-full', tones[tone])} />
    </span>
  );
}
