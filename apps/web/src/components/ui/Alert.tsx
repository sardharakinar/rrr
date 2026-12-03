import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils/cn';

type AlertTone = 'info' | 'success' | 'warning' | 'danger';

const config: Record<AlertTone, { classes: string; Icon: typeof Info }> = {
  info: { classes: 'border-accent/30 bg-accent/10 text-accent', Icon: Info },
  success: { classes: 'border-success/30 bg-success/10 text-success', Icon: CheckCircle2 },
  warning: { classes: 'border-warning/30 bg-warning/10 text-warning', Icon: AlertTriangle },
  danger: { classes: 'border-danger/30 bg-danger/10 text-danger-text', Icon: XCircle },
};

export function Alert({
  tone = 'info',
  title,
  children,
  className,
}: {
  tone?: AlertTone;
  title?: string;
  children?: ReactNode;
  className?: string;
}) {
  const { classes, Icon } = config[tone];
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={cn('flex gap-3 rounded-xl border p-4', classes, className)}>
      <Icon className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 text-sm">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn('text-foreground/80', title && 'mt-1')}>{children}</div>}
      </div>
    </div>
  );
}
