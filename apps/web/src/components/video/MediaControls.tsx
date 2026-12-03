'use client';

import { Mic, MicOff, Video, VideoOff } from 'lucide-react';
import { cn } from '@/lib/utils/cn';

function ToggleButton({
  active,
  onClick,
  onLabel,
  offLabel,
  OnIcon,
  OffIcon,
  disabled,
}: {
  active: boolean;
  onClick: () => void;
  onLabel: string;
  offLabel: string;
  OnIcon: typeof Mic;
  OffIcon: typeof Mic;
  disabled?: boolean;
}) {
  const Icon = active ? OnIcon : OffIcon;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={!active}
      aria-label={active ? onLabel : offLabel}
      title={active ? onLabel : offLabel}
      className={cn(
        'grid h-11 w-11 place-items-center rounded-xl border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-40',
        active ? 'border-border bg-card hover:bg-card-hover' : 'border-danger/40 bg-danger/15 text-danger-text hover:bg-danger/25',
      )}
    >
      <Icon className="h-5 w-5" aria-hidden="true" />
    </button>
  );
}

export function MediaControls({
  audioEnabled,
  videoEnabled,
  onToggleAudio,
  onToggleVideo,
  disabled,
}: {
  audioEnabled: boolean;
  videoEnabled: boolean;
  onToggleAudio: () => void;
  onToggleVideo: () => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      <ToggleButton
        active={audioEnabled}
        onClick={onToggleAudio}
        onLabel="Mute microphone"
        offLabel="Unmute microphone"
        OnIcon={Mic}
        OffIcon={MicOff}
        disabled={disabled}
      />
      <ToggleButton
        active={videoEnabled}
        onClick={onToggleVideo}
        onLabel="Turn camera off"
        offLabel="Turn camera on"
        OnIcon={Video}
        OffIcon={VideoOff}
        disabled={disabled}
      />
    </div>
  );
}
