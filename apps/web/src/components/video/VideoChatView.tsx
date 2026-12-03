'use client';

import { useCallback } from 'react';
import { AdSlot } from '@/components/ads/AdSlot';
import { AgeGateModal } from '@/components/chat/AgeGateModal';
import { ChatControls } from '@/components/chat/ChatControls';
import { ConnectionNotice } from '@/components/chat/ConnectionNotice';
import { MessageComposer } from '@/components/chat/MessageComposer';
import { MessageList } from '@/components/chat/MessageList';
import { ReportDialog } from '@/components/chat/ReportDialog';
import { TakeoverModal } from '@/components/chat/TakeoverModal';
import { useChatPage } from '@/hooks/useChatPage';
import { useChatSession } from '@/hooks/useChatSession';
import { useToast } from '@/providers/ToastProvider';
import { useMediaDevices } from '@/hooks/useMediaDevices';
import { useVideoCall } from '@/hooks/useVideoCall';
import { MediaControls } from './MediaControls';
import { VideoStage } from './VideoStage';

export function VideoChatView() {
  const media = useMediaDevices();
  const mediaReady = media.permission === 'granted' && media.stream !== null;
  const { notify } = useToast();
  const onNotice = useCallback(
    (tone: 'info' | 'warning' | 'danger', message: string) => notify({ tone, title: message }),
    [notify],
  );
  const session = useChatSession('video', { mediaReady, onNotice });
  const canStart = useCallback(() => mediaReady, [mediaReady]);
  const page = useChatPage(session, canStart);
  const call = useVideoCall({
    getSocket: session.getSocket,
    active: session.status === 'connected',
    matchId: session.matchId,
    role: session.role,
    localStream: media.stream,
    audioEnabled: media.audioEnabled,
    videoEnabled: media.videoEnabled,
  });

  return (
    <div className="mx-auto grid h-full max-w-7xl gap-4 overflow-y-auto p-3 sm:p-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:overflow-hidden">
      <div className="flex min-w-0 flex-col gap-3">
        <h1 className="text-lg font-semibold">Video Chat</h1>

        <ConnectionNotice connection={session.connection} onRetry={session.retryConnection} />

        <VideoStage session={session} media={media} call={call} onRequestMedia={media.requestAccess} />

        <div className="flex flex-wrap items-center gap-3">
          <MediaControls
            audioEnabled={media.audioEnabled}
            videoEnabled={media.videoEnabled}
            onToggleAudio={media.toggleAudio}
            onToggleVideo={media.toggleVideo}
            disabled={!mediaReady}
          />
          <div className="h-8 w-px bg-border" aria-hidden="true" />
          <ChatControls
            className="min-w-0 flex-1"
            status={session.status}
            canReport={session.canReport}
            startDisabled={!mediaReady || session.connection !== 'connected'}
            onStart={page.requestStart}
            onNext={session.next}
            onStop={session.stop}
            onReport={page.report.onOpen}
          />
        </div>
        {!mediaReady && session.status === 'idle' && (
          <p className="text-xs text-muted">Allow camera and microphone access to start video matching.</p>
        )}

        <AdSlot position="belowStage" />
      </div>

      <aside className="flex min-h-80 flex-col gap-4 lg:min-h-0">
        <section
          aria-label="Chat with stranger"
          className="flex min-h-80 flex-1 flex-col overflow-hidden rounded-2xl border border-border bg-card lg:min-h-0"
        >
          <h2 className="border-b border-border px-4 py-3 text-sm font-semibold">Chat</h2>
          <MessageList session={session} className="min-h-0 flex-1" />
          <MessageComposer
            disabled={session.status !== 'connected' || !session.messagingAvailable}
            onSend={session.sendMessage}
            onTypingChange={session.setTyping}
          />
        </section>
        <AdSlot position="sidebar" />
      </aside>

      <AgeGateModal {...page.ageGate} />
      <TakeoverModal open={session.conflict} onTakeOver={session.takeOver} onCancel={session.dismissConflict} />
      <ReportDialog open={page.report.open} onClose={page.report.onClose} onSubmit={page.report.onSubmit} />
    </div>
  );
}
