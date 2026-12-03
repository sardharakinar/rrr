'use client';

import { SendHorizonal } from 'lucide-react';
import { useState, type FormEvent, type KeyboardEvent } from 'react';
import { CHAT_LIMITS } from '@/shared/chat.types';
import { cn } from '@/lib/utils/cn';

export function MessageComposer({
  disabled,
  onSend,
  placeholder = 'Type a message…',
  disabledPlaceholder = 'Waiting for a stranger…',
  onTypingChange,
}: {
  disabled: boolean;
  onSend: (text: string) => void;
  onTypingChange?: (isTyping: boolean) => void;
  placeholder?: string;
  disabledPlaceholder?: string;
}) {
  const [text, setText] = useState('');
  const max = CHAT_LIMITS.messageMaxLength;
  const trimmed = text.trim();
  const nearLimit = text.length > max * 0.9;

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    if (disabled || !trimmed) {
      return;
    }
    onSend(trimmed);
    setText('');
    onTypingChange?.(false);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  };

  return (
    <form onSubmit={submit} className="flex items-end gap-2 border-t border-border p-3">
      <div className="relative flex-1">
        <label htmlFor="chat-message" className="sr-only">
          Message
        </label>
        <textarea
          id="chat-message"
          rows={1}
          value={text}
          maxLength={max}
          disabled={disabled}
          onChange={(event) => {
            setText(event.target.value);
            onTypingChange?.(event.target.value.trim().length > 0);
          }}
          onBlur={() => onTypingChange?.(false)}
          onKeyDown={onKeyDown}
          placeholder={disabled ? disabledPlaceholder : placeholder}
          className={cn(
            'block max-h-32 min-h-11 w-full resize-none rounded-xl border border-input-border bg-input px-4 py-2.5 text-sm',
            'placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/60 disabled:opacity-50',
            'field-sizing-content',
          )}
        />
        {nearLimit && (
          <span className="absolute -top-5 right-1 text-[11px] text-warning">
            {text.length}/{max}
          </span>
        )}
      </div>
      <button
        type="submit"
        disabled={disabled || !trimmed}
        className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary text-foreground transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent disabled:opacity-40"
        aria-label="Send message"
      >
        <SendHorizonal className="h-5 w-5" />
      </button>
    </form>
  );
}
