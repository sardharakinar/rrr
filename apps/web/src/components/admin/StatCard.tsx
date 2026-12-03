import type { LucideIcon } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatNumber } from '@/lib/utils/format';
import { cn } from '@/lib/utils/cn';

export type StatTone = 'primary' | 'accent' | 'success' | 'warning' | 'secondary';

const toneClasses: Record<StatTone, string> = {
  primary: 'bg-primary/15 text-secondary',
  accent: 'bg-accent/10 text-accent',
  success: 'bg-success/10 text-success',
  warning: 'bg-warning/10 text-warning',
  secondary: 'bg-secondary/10 text-secondary',
};

export function StatCard({
  label,
  value,
  icon: Icon,
  tone = 'primary',
  hint,
}: {
  label: string;
  value: number | null;
  icon: LucideIcon;
  tone?: StatTone;
  hint?: string;
}) {
  return (
    <Card className="flex items-start justify-between gap-3 p-5 sm:p-5">
      <div className="min-w-0">
        <p className="text-sm text-muted">{label}</p>
        {value === null ? (
          <Skeleton className="mt-2 h-8 w-16" />
        ) : (
          <p className="mt-1 text-3xl font-bold tabular-nums">{formatNumber(value)}</p>
        )}
        {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
      </div>
      <span className={cn('grid h-10 w-10 shrink-0 place-items-center rounded-xl', toneClasses[tone])}>
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
    </Card>
  );
}
