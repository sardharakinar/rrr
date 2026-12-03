import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { prefetchFor } from '@/config/navigation.config';
import { buttonClasses, type ButtonSize, type ButtonVariant } from './button-styles';

interface ButtonLinkProps extends Omit<ComponentProps<typeof Link>, 'className'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  leftIcon?: ReactNode;
}

export function ButtonLink({
  variant = 'primary',
  size = 'md',
  className,
  leftIcon,
  children,
  prefetch,
  ...rest
}: ButtonLinkProps) {
  const resolvedPrefetch = prefetch ?? (typeof rest.href === 'string' ? prefetchFor(rest.href) : undefined);
  return (
    <Link className={buttonClasses(variant, size, className)} prefetch={resolvedPrefetch} {...rest}>
      {leftIcon}
      {children}
    </Link>
  );
}
