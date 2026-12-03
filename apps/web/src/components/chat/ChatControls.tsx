'use client';

import { Flag, Play, Square, SkipForward } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import type { ChatStatus } from '@/lib/chat/chat-session.types';
import { cn } from '@/lib/utils/cn';

export function ChatControls({
  status,
  canReport,
  onStart,
  onNext,
  onStop,
  onReport,
  startDisabled = false,
  className,
}: {
  status: ChatStatus;
  canReport: boolean;
  startDisabled?: boolean;
  onStart: () => void;
  onNext: () => void;
  onStop: () => void;
  onReport: () => void;
  className?: string;
}) {
  return (
    <div className={cn('flex items-center gap-2', className)}>
      {status === 'idle' && (
        <Button className="flex-1 sm:flex-none" onClick={onStart} disabled={startDisabled} leftIcon={<Play className="h-4 w-4" />}>
          Start
        </Button>
      )}

      {status === 'searching' && (
        <Button variant="secondary" className="flex-1 sm:flex-none" onClick={onStop} leftIcon={<Square className="h-4 w-4" />}>
          Cancel
        </Button>
      )}

      {status === 'connected' && (
        <>
          <Button variant="secondary" onClick={onStop} leftIcon={<Square className="h-4 w-4" />}>
            Stop
          </Button>
          <Button className="flex-1 sm:flex-none" onClick={onNext} leftIcon={<SkipForward className="h-4 w-4" />}>
            Next
          </Button>
        </>
      )}

      {status === 'ended' && (
        <Button className="flex-1 sm:flex-none" onClick={onNext} leftIcon={<SkipForward className="h-4 w-4" />}>
          New stranger
        </Button>
      )}

      {canReport && (status === 'connected' || status === 'ended') && (
        <Button variant="danger" onClick={onReport} leftIcon={<Flag className="h-4 w-4" />} className="ml-auto">
          <span className="hidden sm:inline">Report</span>
          <span className="sr-only sm:hidden">Report stranger</span>
        </Button>
      )}
    </div>
  );
}
