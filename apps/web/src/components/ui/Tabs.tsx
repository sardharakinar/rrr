'use client';

import { cn } from '@/lib/utils/cn';

export interface TabOption<T extends string> {
  value: T;
  label: string;
  count?: number;
}

export function Tabs<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: TabOption<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex gap-1 rounded-xl border border-border bg-background/50 p-1">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(option.value)}
            className={cn(
              'inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent',
              selected ? 'bg-primary text-foreground' : 'text-muted hover:bg-card hover:text-foreground',
            )}
          >
            {option.label}
            {option.count !== undefined && (
              <span className={cn('rounded-full px-1.5 text-xs', selected ? 'bg-foreground/20' : 'bg-card-hover')}>
                {option.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
