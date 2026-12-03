import { cn } from '@/lib/utils/cn';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'success';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

const base =
  'inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all duration-200 select-none ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ' +
  'disabled:pointer-events-none disabled:opacity-50 active:scale-[0.98]';

const variants: Record<ButtonVariant, string> = {
  primary:
    'bg-primary text-foreground shadow-lg shadow-primary/25 hover:bg-primary-hover hover:shadow-primary/40',
  secondary: 'bg-card text-foreground border border-border hover:bg-card-hover',
  outline: 'border border-border text-foreground hover:border-secondary hover:bg-card',
  ghost: 'text-muted hover:text-foreground hover:bg-card',
  danger: 'bg-danger/15 text-danger-text border border-danger/30 hover:bg-danger/25 hover:border-danger/60',
  success: 'bg-success/15 text-success border border-success/30 hover:bg-success/25 hover:border-success/60',
};

const sizes: Record<ButtonSize, string> = {
  sm: 'h-9 px-3 text-sm',
  md: 'h-11 px-5 text-sm',
  lg: 'h-13 px-7 text-base',
  icon: 'h-11 w-11',
};

export function buttonClasses(
  variant: ButtonVariant = 'primary',
  size: ButtonSize = 'md',
  className?: string,
): string {
  return cn(base, variants[variant], sizes[size], className);
}
