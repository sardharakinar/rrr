'use client';

import { AlertCircle, Check, Clock3, MessageSquareDashed, Search, UserX } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { CountryFlag } from '@/components/ui/CountryFlag';
import { Spinner } from '@/components/ui/Spinner';
import { END_REASON_TEXT, type ChatSessionState } from '@/lib/chat/chat-session.types';
import { countryName } from '@/lib/geo/countries';
import { cn } from '@/lib/utils/cn';
import { formatTime } from '@/lib/utils/format';

function SystemNotice({ children, tone = 'neutral' }: { children: React.ReactNode; tone?: 'neutral' | 'danger' }) {
  return (
    <div className="flex justify-center py-1">
      <span
        className={cn(
          'max-w-[90%] rounded-2xl border px-3 py-1.5 text-center text-xs leading-relaxed',
          tone === 'danger' ? 'border-danger/30 bg-danger/10 text-danger-text' : 'border-border bg-background/60 text-muted',
        )}
      >
        {children}
      </span>
    </div>
  );
}

function TypingIndicator() {
  return (
    <div className="flex items-center gap-2 text-xs text-muted" aria-live="polite">
      <span className="inline-flex gap-1 rounded-2xl rounded-bl-md bg-card-hover px-3 py-2.5" aria-hidden="true">
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted [animation-delay:-0.3s]" />
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted [animation-delay:-0.15s]" />
        <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted" />
      </span>
      Stranger is typing…
    </div>
  );
}

export function MessageList({
  session,
  className,
}: {
  session: Pick<ChatSessionState, 'status' | 'messages' | 'partner' | 'strangerTyping' | 'endReason' | 'mode'>;
  className?: string;
}) {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [session.messages.length, session.strangerTyping, session.status]);

  if (session.status === 'idle') {
    return (
      <div className={cn('grid place-items-center p-6 text-center', className)}>
        <div className="space-y-3">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-secondary">
            <MessageSquareDashed className="h-7 w-7" aria-hidden="true" />
          </span>
          <p className="font-semibold">Ready when you are</p>
          <p className="mx-auto max-w-xs text-sm text-muted">
            {session.mode === 'video'
              ? 'Messages with your video partner will appear here.'
              : 'Press Start to be matched with a random stranger.'}
          </p>
        </div>
      </div>
    );
  }

  if (session.status === 'searching') {
    return (
      <div className={cn('grid place-items-center p-6 text-center', className)}>
        <div className="space-y-4">
          <span className="relative mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-warning/10 text-warning">
            <Search className="h-7 w-7" aria-hidden="true" />
          </span>
          <p className="inline-flex items-center gap-2 font-semibold">
            <Spinner size="sm" className="text-warning" /> Finding someone to talk to…
          </p>
          <p className="text-sm text-muted">This usually takes a few seconds.</p>
        </div>
      </div>
    );
  }

  return (
    <div className={cn('overflow-y-auto overscroll-contain p-4', className)} aria-label="Chat messages" role="log">
      <div className="flex flex-col gap-2.5">
        <SystemNotice>
          You are now chatting with a stranger from{' '}
          <CountryFlag code={session.partner?.country} size="sm" className="mx-0.5 inline-block align-[-2px]" />{' '}
          {countryName(session.partner?.country)}. Say hi!
        </SystemNotice>

        {session.messages.map((message) => {
          const mine = message.author === 'me';
          return (
            <div key={message.id} className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
              <div
                className={cn(
                  'max-w-[80%] rounded-2xl px-3.5 py-2 text-sm',
                  mine ? 'rounded-br-md bg-primary text-foreground' : 'rounded-bl-md bg-card-hover text-foreground',
                  message.delivery === 'sending' && 'opacity-70',
                  message.delivery === 'failed' && 'bg-danger/20 ring-1 ring-danger/50',
                )}
              >
                <span className="sr-only">{mine ? 'You' : 'Stranger'}: </span>
                <p className="whitespace-pre-wrap break-words">{message.text}</p>
                <p
                  className={cn(
                    'mt-0.5 flex items-center justify-end gap-1 text-[10px]',
                    mine ? 'text-foreground' : 'text-muted',
                  )}
                >
                  {formatTime(message.at)}
                  {mine && message.delivery === 'sending' && <Clock3 className="h-3 w-3" aria-label="Sending" />}
                  {mine && message.delivery === 'sent' && <Check className="h-3 w-3" aria-label="Delivered" />}
                </p>
                {mine && message.delivery === 'failed' && (
                  <p className="mt-1 flex items-center gap-1 text-[11px] text-danger-text">
                    <AlertCircle className="h-3 w-3" aria-hidden="true" /> Not delivered
                  </p>
                )}
              </div>
            </div>
          );
        })}

        {session.strangerTyping && session.status === 'connected' && <TypingIndicator />}

        {session.status === 'ended' && session.endReason && (
          <SystemNotice tone="danger">
            <UserX className="mr-1.5 inline-block h-3.5 w-3.5 align-[-2px]" aria-hidden="true" />
            {END_REASON_TEXT[session.endReason]}
          </SystemNotice>
        )}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
