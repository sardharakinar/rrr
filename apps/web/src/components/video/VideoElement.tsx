'use client';

import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils/cn';

export function VideoElement({
  stream,
  muted,
  mirrored = false,
  label,
  className,
  onAutoplayBlocked,
}: {
  stream: MediaStream | null;
  muted: boolean;
  mirrored?: boolean;
  label: string;
  className?: string;
  onAutoplayBlocked?: () => void;
}) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (!element) {
      return;
    }
    if (element.srcObject !== stream) {
      element.srcObject = stream;
    }
    if (stream) {
      element.play().catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'NotAllowedError') {
          onAutoplayBlocked?.();
        }
      });
    }
  }, [stream, muted, onAutoplayBlocked]);

  return (
    <video
      ref={ref}
      aria-label={label}
      autoPlay
      playsInline
      muted={muted}
      className={cn('h-full w-full object-cover', mirrored && '-scale-x-100', className)}
    />
  );
}
