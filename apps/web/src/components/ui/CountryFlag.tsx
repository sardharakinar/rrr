import { Globe } from 'lucide-react';
import Image from 'next/image';
import { countryName, isCountryCode } from '@/lib/geo/countries';
import { cn } from '@/lib/utils/cn';

const sizes = {
  sm: 'h-3.5 w-[21px]',
  md: 'h-4 w-6',
  lg: 'h-6 w-9',
} as const;

export function CountryFlag({
  code,
  size = 'md',
  className,
}: {
  code: string | null | undefined;
  size?: keyof typeof sizes;
  className?: string;
}) {
  if (!isCountryCode(code)) {
    return <Globe className={cn('shrink-0 text-muted', size === 'lg' ? 'h-6 w-6' : 'h-4 w-4', className)} aria-label="Unknown country" />;
  }
  return (
    <Image
      src={`/flags/${code}.svg`}
      alt={countryName(code)}
      width={size === 'lg' ? 36 : 24}
      height={size === 'lg' ? 24 : 16}
      unoptimized
      className={cn('shrink-0 rounded-[3px] object-cover ring-1 ring-border', sizes[size], className)}
    />
  );
}

export function CountryLabel({ code, size = 'md' }: { code: string | null | undefined; size?: keyof typeof sizes }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <CountryFlag code={code} size={size} />
      <span className="truncate">{countryName(code)}</span>
    </span>
  );
}
