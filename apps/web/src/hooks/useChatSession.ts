'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { appConfig } from '@/config/app.config';
import { getGuestToken } from '@/lib/auth/guest-token';
import type { ChatMessage, ChatSession, ChatSessionState, ReportInput } from '@/lib/chat/chat-session.types';
import { createChatSocket, type ChatClientSocket } from '@/lib/socket/create-chat-socket';
import { useAuth } from '@/providers/AuthProvider';
import { CHAT_LIMITS, ERROR_CODES, SOCKET_ERRORS, type ApiResponse, type ChatMode, type QueueStateResult } from '@/shared';

export type ConnectionState = 'connecting' | 'connected' | 'reconnecting' | 'unavailable';

export interface ChatSessionExtras {
  connection: ConnectionState;
  getSocket: () => ChatClientSocket | null;
  retryConnection: () => void;
  conflict: boolean;
  takeOver: () => void;
  dismissConflict: () => void;
  messagingAvailable: boolean;
}

interface UseChatSessionOptions {
  mediaReady?: boolean;
  onNotice?: (tone: 'info' | 'warning' | 'danger', message: string) => void;
}


function initialState(mode: ChatMode): ChatSessionState {
  return {
    mode,
    status: 'idle',
    matchId: null,
    role: null,
    partner: null,
    startedAt: null,
    endedAt: null,
    endReason: null,
    messages: [],
    strangerTyping: false,
    canReport: false,
  };
}

export function useChatSession(mode: ChatMode, options: UseChatSessionOptions = {}): ChatSession & ChatSessionExtras {
  const { status: authStatus } = useAuth();
  const [state, setState] = useState<ChatSessionState>(() => initialState(mode));
  const [connection, setConnection] = useState<ConnectionState>('connecting');
  const [conflict, setConflict] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const socketRef = useRef<ChatClientSocket | null>(null);
  const stateRef = useRef(state);
  const optionsRef = useRef(options);
  const reportTimer = useRef<number | undefined>(undefined);
  const strangerTypingTimer = useRef<number | undefined>(undefined);
  const typingIdleTimer = useRef<number | undefined>(undefined);
  const typingState = useRef({ active: false, lastSentAt: 0 });
  const localIdCounter = useRef(0);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    optionsRef.current = options;
  });

  const notice = useCallback((tone: 'info' | 'warning' | 'danger', message: string) => {
    optionsRef.current.onNotice?.(tone, message);
  }, []);

  const scheduleReportExpiry = useCallback(() => {
    window.clearTimeout(reportTimer.current);
    reportTimer.current = window.setTimeout(() => {
      setState((current) => (current.status === 'ended' ? { ...current, canReport: false } : current));
    }, CHAT_LIMITS.reportWindowMs);
  }, []);

  useEffect(() => {
    if (authStatus === 'loading') {
      return;
    }
    let cancelled = false;
    let usingGuestToken = authStatus !== 'authenticated';
    let socket: ChatClientSocket | null = null;

    const endLocally = () => {
      setState((current) =>
        current.status === 'connected'
          ? { ...current, status: 'ended', endedAt: Date.now(), endReason: 'connection_lost', strangerTyping: false }
          : current.status === 'searching'
            ? initialState(mode)
            : current,
      );
    };

    const setup = async () => {
      let guestToken: string | undefined;
      if (usingGuestToken) {
        try {
          guestToken = await getGuestToken();
        } catch {
          if (!cancelled) {
            setConnection('unavailable');
          }
          return;
        }
      }
      if (cancelled) {
        return;
      }

      socket = createChatSocket(guestToken ? { guestToken } : {});
      socketRef.current = socket;
      const current = socket;

      current.on('connect', () => setConnection('connected'));
      current.on('connect_error', (error) => {
        if (error.message === SOCKET_ERRORS.UNAUTHORIZED && !usingGuestToken) {
          usingGuestToken = true;
          void getGuestToken()
            .then((token) => {
              if (cancelled) {
                return;
              }
              current.auth = { guestToken: token };
              current.connect();
            })
            .catch(() => setConnection('unavailable'));
          return;
        }
        if (!current.active) {
          setConnection('unavailable');
        }
      });
      current.on('disconnect', (reason) => {
        endLocally();
        if (reason === 'io client disconnect') {
          return;
        }
        setConnection(current.active ? 'reconnecting' : 'unavailable');
      });
      current.io.on('reconnect_failed', () => setConnection('unavailable'));

      const resetTyping = () => {
        window.clearTimeout(strangerTypingTimer.current);
        window.clearTimeout(typingIdleTimer.current);
        typingState.current = { active: false, lastSentAt: 0 };
      };

      current.on('queue:searching', () => {
        resetTyping();
        setState({ ...initialState(mode), status: 'searching' });
      });
      current.on('match:found', (event) => {
        resetTyping();
        window.clearTimeout(reportTimer.current);
        setState({
          ...initialState(mode),
          status: 'connected',
          matchId: event.matchId,
          role: event.role,
          partner: { country: event.partner.country },
          startedAt: Date.now(),
          canReport: true,
        });
      });
      current.on('match:ended', (event) => {
        if (event.reason === 'self_next') {
          return;
        }
        resetTyping();
        setState((existing) =>
          existing.matchId === event.matchId
            ? { ...existing, status: 'ended', endedAt: Date.now(), endReason: event.reason, strangerTyping: false }
            : existing,
        );
        scheduleReportExpiry();
      });
      current.on('chat:message', (event) => {
        window.clearTimeout(strangerTypingTimer.current);
        const message: ChatMessage = { id: event.id, author: 'stranger', text: event.text, at: Date.parse(event.at) || Date.now() };
        setState((existing) =>
          existing.status === 'connected'
            ? { ...existing, strangerTyping: false, messages: [...existing.messages, message] }
            : existing,
        );
      });
      current.on('chat:typing', (event) => {
        window.clearTimeout(strangerTypingTimer.current);
        setState((existing) =>
          existing.status === 'connected' ? { ...existing, strangerTyping: event.isTyping } : existing,
        );
        if (event.isTyping) {
          strangerTypingTimer.current = window.setTimeout(() => {
            setState((existing) => ({ ...existing, strangerTyping: false }));
          }, appConfig.chat.strangerTypingTimeoutMs);
        }
      });

      current.on('session:replaced', () => {
        setState((existing) => (existing.status === 'ended' ? existing : initialState(mode)));
        notice('info', 'Your chat moved to another tab.');
      });

      current.connect();
    };

    void setup();

    return () => {
      cancelled = true;
      window.clearTimeout(reportTimer.current);
      window.clearTimeout(strangerTypingTimer.current);
      window.clearTimeout(typingIdleTimer.current);
      if (socket) {
        socket.removeAllListeners();
        socket.io.removeAllListeners();
        socket.disconnect();
      }
      socketRef.current = null;
    };
  }, [authStatus, attempt, mode, notice, scheduleReportExpiry]);

  const send = useCallback(
    async (
      event: 'queue:join' | 'queue:leave' | 'chat:next' | 'chat:stop',
      payload?: { mode: ChatMode; mediaReady?: boolean; takeover?: boolean },
    ): Promise<ApiResponse<QueueStateResult> | null> => {
      const socket = socketRef.current;
      if (!socket || !socket.connected) {
        notice('warning', 'Not connected to the chat server yet. Please try again in a moment.');
        return null;
      }
      try {
        const timed = socket.timeout(appConfig.socket.ackTimeoutMs);
        return event === 'queue:join' && payload
          ? await timed.emitWithAck('queue:join', payload)
          : await timed.emitWithAck(event as 'queue:leave');
      } catch {
        notice('warning', 'The chat server did not respond. Please try again.');
        return null;
      }
    },
    [notice],
  );

  const handleFailure = useCallback(
    (response: ApiResponse<QueueStateResult> | null, revertTo: ChatSessionState | null) => {
      if (!response || response.ok) {
        return;
      }
      if (revertTo) {
        setState(revertTo);
      }
      if (response.error.code === ERROR_CODES.SESSION_ACTIVE_ELSEWHERE) {
        setConflict(true);
        return;
      }
      notice(response.error.code === ERROR_CODES.RATE_LIMITED ? 'info' : 'danger', response.error.message);
    },
    [notice],
  );

  const join = useCallback(
    async (takeover: boolean) => {
      const previous = stateRef.current;
      setState({ ...initialState(mode), status: 'searching' });
      const response = await send('queue:join', {
        mode,
        ...(optionsRef.current.mediaReady ? { mediaReady: true } : {}),
        ...(takeover ? { takeover: true } : {}),
      });
      if (!response) {
        setState(previous);
        return;
      }
      handleFailure(response, previous);
    },
    [handleFailure, mode, send],
  );

  const start = useCallback(() => {
    void join(false);
  }, [join]);

  const takeOver = useCallback(() => {
    setConflict(false);
    void join(true);
  }, [join]);

  const next = useCallback(() => {
    const previous = stateRef.current;
    if (previous.status === 'ended' || previous.status === 'idle') {
      void join(false);
      return;
    }
    void send('chat:next').then((response) => handleFailure(response, null));
  }, [handleFailure, join, send]);

  const stop = useCallback(() => {
    const previous = stateRef.current;
    if (previous.status === 'searching') {
      setState(initialState(mode));
    }
    void send('chat:stop').then((response) => handleFailure(response, previous));
  }, [handleFailure, mode, send]);

  const getSocket = useCallback(() => socketRef.current, []);

  const retryConnection = useCallback(() => {
    setConnection('connecting');
    setAttempt((value) => value + 1);
  }, []);

  const emitTyping = useCallback((isTyping: boolean) => {
    const socket = socketRef.current;
    if (!socket?.connected || stateRef.current.status !== 'connected') {
      return;
    }
    socket.emit('chat:typing', { isTyping });
  }, []);

  const setTyping = useCallback(
    (isTyping: boolean) => {
      const typing = typingState.current;
      window.clearTimeout(typingIdleTimer.current);
      if (!isTyping) {
        if (typing.active) {
          typing.active = false;
          emitTyping(false);
        }
        return;
      }
      const now = Date.now();
      if (!typing.active || now - typing.lastSentAt > appConfig.chat.typingThrottleMs) {
        typing.active = true;
        typing.lastSentAt = now;
        emitTyping(true);
      }
      typingIdleTimer.current = window.setTimeout(() => {
        if (typingState.current.active) {
          typingState.current.active = false;
          emitTyping(false);
        }
      }, appConfig.chat.typingIdleMs);
    },
    [emitTyping],
  );

  const updateDelivery = useCallback((localId: string, delivery: ChatMessage['delivery'], serverId?: string) => {
    setState((existing) => ({
      ...existing,
      messages: existing.messages.map((message) =>
        message.id === localId ? { ...message, delivery, ...(serverId ? { id: serverId } : {}) } : message,
      ),
    }));
  }, []);

  const sendMessage = useCallback(
    (raw: string) => {
      const text = raw.trim();
      const socket = socketRef.current;
      if (!text || stateRef.current.status !== 'connected' || !socket?.connected) {
        return;
      }
      window.clearTimeout(typingIdleTimer.current);
      typingState.current.active = false;
      localIdCounter.current += 1;
      const localId = `local-${localIdCounter.current}`;
      const matchId = stateRef.current.matchId;
      setState((existing) => ({
        ...existing,
        messages: [...existing.messages, { id: localId, author: 'me', text, at: Date.now(), delivery: 'sending' }],
      }));
      socket
        .timeout(appConfig.socket.ackTimeoutMs)
        .emitWithAck('chat:message', { text })
        .then((response) => {
          if (stateRef.current.matchId !== matchId) {
            return;
          }
          if (response.ok) {
            updateDelivery(localId, 'sent', response.data.id);
            return;
          }
          updateDelivery(localId, 'failed');
          if (response.error.code === ERROR_CODES.RATE_LIMITED) {
            notice('info', 'You are sending messages too fast.');
          }
        })
        .catch(() => {
          if (stateRef.current.matchId === matchId) {
            updateDelivery(localId, 'failed');
          }
        });
    },
    [notice, updateDelivery],
  );

  const report = useCallback(async (input: ReportInput) => {
    const socket = socketRef.current;
    const matchId = stateRef.current.matchId;
    if (!socket?.connected || !matchId) {
      throw new Error('You are not connected to the chat server.');
    }
    let response;
    try {
      response = await socket
        .timeout(appConfig.socket.ackTimeoutMs)
        .emitWithAck('report:submit', { matchId, reason: input.reason, ...(input.details ? { details: input.details } : {}) });
    } catch {
      throw new Error('The chat server did not respond. Please try again.');
    }
    if (!response.ok) {
      throw new Error(response.error.message);
    }
    setState((existing) => (existing.matchId === matchId ? { ...existing, canReport: false } : existing));
  }, []);

  return {
    ...state,
    start,
    next,
    stop,
    sendMessage,
    setTyping,
    report,
    connection,
    getSocket,
    retryConnection,
    conflict,
    takeOver,
    dismissConflict: () => setConflict(false),
    messagingAvailable: true,
  };
}
