'use client';

import { useCallback } from 'react';
import { AdSlot } from '@/components/ads/AdSlot';
import { useChatPage } from '@/hooks/useChatPage';
import { useChatSession } from '@/hooks/useChatSession';
import { useToast } from '@/providers/ToastProvider';
import { AgeGateModal } from './AgeGateModal';
import { ChatControls } from './ChatControls';
import { ChatStatusBar } from './ChatStatusBar';
import { ConnectionNotice } from './ConnectionNotice';
import { MessageComposer } from './MessageComposer';
import { MessageList } from './MessageList';
import { ReportDialog } from './ReportDialog';
import { TakeoverModal } from './TakeoverModal';

export function TextChatView() {
  const { notify } = useToast();
  const onNotice = useCallback(
    (tone: 'info' | 'warning' | 'danger', message: string) => notify({ tone, title: message }),
    [notify],
  );
  const session = useChatSession('text', { onNotice });
  const page = useChatPage(session);

  return (
    <div className="mx-auto flex h-full max-w-3xl flex-col gap-3 p-3 sm:p-6">
      <h1 className="text-lg font-semibold">Text Chat</h1>

      <ConnectionNotice connection={session.connection} onRetry={session.retryConnection} />

      <section
        aria-label="Conversation"
        className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border bg-card"
      >
        <ChatStatusBar session={session} className="border-b border-border px-4 py-3" />
        <MessageList session={session} className="min-h-0 flex-1" />
        <MessageComposer
          disabled={session.status !== 'connected' || !session.messagingAvailable}
          onSend={session.sendMessage}
          onTypingChange={session.setTyping}
        />
      </section>

      <ChatControls
        status={session.status}
        canReport={session.canReport}
        startDisabled={session.connection !== 'connected'}
        onStart={page.requestStart}
        onNext={session.next}
        onStop={session.stop}
        onReport={page.report.onOpen}
      />

      <AdSlot position="belowStage" />

      <AgeGateModal {...page.ageGate} />
      <TakeoverModal open={session.conflict} onTakeOver={session.takeOver} onCancel={session.dismissConflict} />
      <ReportDialog open={page.report.open} onClose={page.report.onClose} onSubmit={page.report.onSubmit} />
    </div>
  );
}
