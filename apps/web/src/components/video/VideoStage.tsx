'use client';

import { AlertTriangle, MicOff, Search, UserX, Volume2, VideoOff } from 'lucide-react';
import { useCallback, useState } from 'react';
import { ChatStatusBar } from '@/components/chat/ChatStatusBar';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import type { CallState, RemoteMediaState } from '@/hooks/useVideoCall';
import { END_REASON_TEXT, type ChatSessionState } from '@/lib/chat/chat-session.types';
import type { MediaControlsState } from '@/lib/media/media.types';
import { PermissionGate } from './PermissionGate';
import { VideoElement } from './VideoElement';

function Overlay({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 grid place-items-center bg-linear-to-br from-card via-background to-card p-6 text-center">
      {children}
    </div>
  );
}

export function VideoStage({
  session,
  media,
  call,
  onRequestMedia,
}: {
  session: ChatSessionState;
  media: MediaControlsState;
  call: { callState: CallState; remoteStream: MediaStream | null; remoteMedia: RemoteMediaState };
  onRequestMedia: () => void;
}) {
  const [blockedFor, setBlockedFor] = useState<MediaStream | null>(null);
  const [unmutedFor, setUnmutedFor] = useState<MediaStream | null>(null);
  const remote = call.remoteStream;
  const autoplayBlocked = remote !== null && blockedFor === remote && unmutedFor !== remote;
  const onAutoplayBlocked = useCallback(() => setBlockedFor(remote), [remote]);
  const connected = session.status === 'connected';
  const showRemote = connected && remote !== null && call.callState !== 'failed';

  let overlay: React.ReactNode = null;
  if (session.status === 'searching') {
    overlay = (
      <div className="flex flex-col items-center gap-3 text-sm text-muted">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-warning/10 text-warning">
          <Search className="h-7 w-7" aria-hidden="true" />
        </span>
        <span className="inline-flex items-center gap-2">
          <Spinner size="sm" className="text-warning" /> Finding someone…
        </span>
      </div>
    );
  } else if (session.status === 'ended' && session.endReason) {
    overlay = (
      <div className="flex flex-col items-center gap-3 text-sm text-muted">
        <UserX className="h-9 w-9 text-danger-text" aria-hidden="true" />
        {END_REASON_TEXT[session.endReason]}
      </div>
    );
  } else if (session.status === 'idle') {
    overlay = <span className="text-sm text-muted">Press Start to meet someone new</span>;
  } else if (call.callState === 'failed') {
    overlay = (
      <div className="flex max-w-xs flex-col items-center gap-3 text-sm text-muted" role="alert">
        <AlertTriangle className="h-9 w-9 text-warning" aria-hidden="true" />
        <span className="font-medium text-foreground">Couldn&apos;t connect video</span>
        A network or firewall is blocking the call. You can keep chatting by text, or press Next.
      </div>
    );
  } else if (!showRemote || call.callState === 'connecting' || call.callState === 'reconnecting') {
    overlay = (
      <span className="inline-flex items-center gap-2 text-sm text-muted" role="status">
        <Spinner size="sm" /> {call.callState === 'reconnecting' ? 'Reconnecting video…' : 'Connecting video…'}
      </span>
    );
  } else if (!call.remoteMedia.video) {
    overlay = (
      <div className="flex flex-col items-center gap-3 text-sm text-muted">
        <VideoOff className="h-9 w-9" aria-hidden="true" />
        The stranger turned off their camera
      </div>
    );
  }

  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-border bg-background sm:aspect-video">
      {showRemote && (
        <VideoElement
          stream={remote}
          muted={autoplayBlocked}
          label="Stranger's video"
          className="absolute inset-0"
          onAutoplayBlocked={onAutoplayBlocked}
        />
      )}
      {overlay && <Overlay>{overlay}</Overlay>}

      <div className="absolute inset-x-0 top-0 bg-linear-to-b from-background/80 to-transparent px-4 pb-6 pt-3">
        <ChatStatusBar session={session} />
      </div>

      {connected && showRemote && !call.remoteMedia.audio && (
        <span className="absolute left-3 bottom-3 inline-flex items-center gap-1.5 rounded-md bg-background/75 px-2 py-1 text-xs backdrop-blur">
          <MicOff className="h-3.5 w-3.5 text-danger-text" aria-hidden="true" /> Stranger is muted
        </span>
      )}

      {autoplayBlocked && (
        <div className="absolute inset-x-0 bottom-16 flex justify-center">
          <Button size="sm" onClick={() => setUnmutedFor(remote)} leftIcon={<Volume2 className="h-4 w-4" />}>
            Tap to enable sound
          </Button>
        </div>
      )}

      {media.permission === 'granted' && media.stream && (
        <div className="absolute bottom-3 right-3 aspect-[3/4] w-24 overflow-hidden rounded-xl border border-border bg-background shadow-xl sm:aspect-video sm:w-44">
          <VideoElement stream={media.stream} muted mirrored label="Your camera preview" />
          {!media.videoEnabled && (
            <div className="absolute inset-0 grid place-items-center bg-card">
              <VideoOff className="h-6 w-6 text-muted" aria-hidden="true" />
            </div>
          )}
          <span className="absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 rounded bg-background/70 px-1.5 py-0.5 text-[10px] font-medium">
            You {!media.audioEnabled && <MicOff className="h-3 w-3 text-danger-text" aria-label="Your microphone is muted" />}
          </span>
        </div>
      )}

      {media.permission !== 'granted' && <PermissionGate permission={media.permission} onRequest={onRequestMedia} />}
    </div>
  );
}
