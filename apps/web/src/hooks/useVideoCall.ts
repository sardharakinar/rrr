'use client';

import { useEffect, useRef, useState } from 'react';
import { appConfig } from '@/config/app.config';
import { publicEnv } from '@/config/env';
import type { ChatClientSocket } from '@/lib/socket/create-chat-socket';
import type {
  MatchRole,
  RtcCandidateInit,
  RtcCandidatePayload,
  RtcConfigResult,
  RtcDescriptionPayload,
  RtcMediaStatePayload,
  RtcSignalBase,
} from '@/shared';

export type CallState = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'failed';

export interface RemoteMediaState {
  audio: boolean;
  video: boolean;
}

interface CallSnapshot {
  matchId: string | null;
  state: CallState;
  remoteStream: MediaStream | null;
  remoteMedia: RemoteMediaState;
}

interface UseVideoCallParams {
  getSocket: () => ChatClientSocket | null;
  active: boolean;
  matchId: string | null;
  role: MatchRole | null;
  localStream: MediaStream | null;
  audioEnabled: boolean;
  videoEnabled: boolean;
}

const DEFAULT_REMOTE_MEDIA: RemoteMediaState = { audio: true, video: true };

function forceRelayRequested(): boolean {
  if (publicEnv.NEXT_PUBLIC_WEBRTC_RELAY_ONLY) {
    return true;
  }
  return process.env.NODE_ENV !== 'production' && new URLSearchParams(window.location.search).has('forceRelay');
}

export function useVideoCall({ getSocket, active, matchId, role, localStream, audioEnabled, videoEnabled }: UseVideoCallParams) {
  const [call, setCall] = useState<CallSnapshot>({
    matchId: null,
    state: 'connecting',
    remoteStream: null,
    remoteMedia: DEFAULT_REMOTE_MEDIA,
  });
  const mediaRef = useRef({ audio: audioEnabled, video: videoEnabled });

  useEffect(() => {
    mediaRef.current = { audio: audioEnabled, video: videoEnabled };
  }, [audioEnabled, videoEnabled]);

  const ready = active && matchId !== null && role !== null && localStream !== null;

  useEffect(() => {
    if (!ready || !matchId || !role || !localStream) {
      return;
    }
    const socket = getSocket();
    if (!socket) {
      return;
    }

    let disposed = false;
    let pc: RTCPeerConnection | null = null;
    let partnerReady = false;
    let repliedReady = false;
    let offered = false;
    let restarted = false;
    let failTimer: number | undefined;
    let disconnectTimer: number | undefined;
    const pendingCandidates: RtcCandidateInit[] = [];
    const deferred: Array<() => Promise<void>> = [];

    const update = (patch: Partial<CallSnapshot>) => {
      if (disposed) {
        return;
      }
      setCall((previous) => {
        const base: CallSnapshot =
          previous.matchId === matchId
            ? previous
            : { matchId, state: 'connecting', remoteStream: null, remoteMedia: DEFAULT_REMOTE_MEDIA };
        return { ...base, ...patch, matchId };
      });
    };

    const mine = (event: RtcSignalBase) => event.matchId === matchId;

    const sendMediaState = () => {
      socket.emit('rtc:media-state', { matchId, ...mediaRef.current });
    };

    const flushCandidates = async () => {
      if (!pc) {
        return;
      }
      for (const candidate of pendingCandidates.splice(0)) {
        await pc.addIceCandidate(candidate).catch(() => undefined);
      }
    };

    const applyBitrateCap = async () => {
      if (!pc) {
        return;
      }
      for (const sender of pc.getSenders()) {
        if (sender.track?.kind !== 'video') {
          continue;
        }
        const parameters = sender.getParameters();
        if (!parameters.encodings || parameters.encodings.length === 0) {
          continue;
        }
        parameters.encodings = parameters.encodings.map((encoding) => ({
          ...encoding,
          maxBitrate: appConfig.video.maxVideoBitrateKbps * 1000,
        }));
        await sender.setParameters(parameters).catch(() => undefined);
      }
    };

    const makeOffer = async (iceRestart: boolean) => {
      if (!pc || disposed) {
        return;
      }
      const offer = await pc.createOffer(iceRestart ? { iceRestart: true } : undefined);
      if (disposed) {
        return;
      }
      await pc.setLocalDescription(offer);
      socket.emit('rtc:offer', { matchId, sdp: offer.sdp ?? '' });
      await applyBitrateCap();
    };

    const maybeOffer = () => {
      if (role === 'initiator' && pc && partnerReady && !offered) {
        offered = true;
        void makeOffer(false).catch(() => update({ state: 'failed' }));
      }
    };

    const markFailedLater = (ms: number) => {
      window.clearTimeout(failTimer);
      failTimer = window.setTimeout(() => {
        if (pc?.connectionState !== 'connected') {
          update({ state: 'failed' });
        }
      }, ms);
    };

    const handleFailure = () => {
      if (disposed || !pc) {
        return;
      }
      if (!restarted) {
        restarted = true;
        update({ state: 'reconnecting' });
        if (role === 'initiator') {
          pc.restartIce();
          void makeOffer(true).catch(() => update({ state: 'failed' }));
        }
        markFailedLater(appConfig.video.iceRestartTimeoutMs);
        return;
      }
      update({ state: 'failed' });
    };

    let reportedRelayed: boolean | null = null;
    const reportTransport = async (connection: RTCPeerConnection) => {
      const stats = await connection.getStats();
      let relayed = false;
      stats.forEach((report) => {
        if (report.type === 'transport' && report.selectedCandidatePairId) {
          const selected = stats.get(report.selectedCandidatePairId) as { localCandidateId?: string; remoteCandidateId?: string } | undefined;
          const local = selected?.localCandidateId ? (stats.get(selected.localCandidateId) as { candidateType?: string } | undefined) : undefined;
          const remote = selected?.remoteCandidateId ? (stats.get(selected.remoteCandidateId) as { candidateType?: string } | undefined) : undefined;
          relayed = local?.candidateType === 'relay' || remote?.candidateType === 'relay';
        }
      });
      if (!disposed && relayed !== reportedRelayed) {
        reportedRelayed = relayed;
        socket.emit('rtc:transport', { matchId, relayed });
      }
    };

    const onReady = (event: RtcSignalBase) => {
      if (!mine(event)) {
        return;
      }
      partnerReady = true;
      if (pc && !repliedReady) {
        repliedReady = true;
        socket.emit('rtc:ready', { matchId });
        sendMediaState();
      }
      maybeOffer();
    };

    const onOffer = async (event: RtcDescriptionPayload) => {
      if (!mine(event) || role !== 'receiver') {
        return;
      }
      if (!pc) {
        deferred.push(() => onOffer(event));
        return;
      }
      await pc.setRemoteDescription({ type: 'offer', sdp: event.sdp });
      await flushCandidates();
      const answer = await pc.createAnswer();
      if (disposed) {
        return;
      }
      await pc.setLocalDescription(answer);
      socket.emit('rtc:answer', { matchId, sdp: answer.sdp ?? '' });
      await applyBitrateCap();
    };

    const onAnswer = async (event: RtcDescriptionPayload) => {
      if (!mine(event) || role !== 'initiator' || !pc) {
        return;
      }
      await pc.setRemoteDescription({ type: 'answer', sdp: event.sdp });
      await flushCandidates();
    };

    const onCandidate = async (event: RtcCandidatePayload) => {
      if (!mine(event)) {
        return;
      }
      if (!pc || !pc.remoteDescription) {
        pendingCandidates.push(event.candidate);
        return;
      }
      await pc.addIceCandidate(event.candidate).catch(() => undefined);
    };

    const onMediaState = (event: RtcMediaStatePayload) => {
      if (mine(event)) {
        update({ remoteMedia: { audio: event.audio, video: event.video } });
      }
    };

    const safe =
      <T,>(handler: (event: T) => Promise<void> | void) =>
      (event: T) => {
        void Promise.resolve(handler(event)).catch(() => update({ state: 'failed' }));
      };

    const handlers = {
      ready: safe(onReady),
      offer: safe(onOffer),
      answer: safe(onAnswer),
      candidate: safe(onCandidate),
      mediaState: safe(onMediaState),
    };
    socket.on('rtc:ready', handlers.ready);
    socket.on('rtc:offer', handlers.offer);
    socket.on('rtc:answer', handlers.answer);
    socket.on('rtc:ice-candidate', handlers.candidate);
    socket.on('rtc:media-state', handlers.mediaState);

    const setup = async () => {
      let config: RtcConfigResult = { iceServers: [], expiresAt: null };
      try {
        const response = await socket.timeout(appConfig.socket.ackTimeoutMs).emitWithAck('rtc:config');
        if (response.ok) {
          config = response.data;
        }
      } catch {
        config = { iceServers: [], expiresAt: null };
      }
      if (disposed) {
        return;
      }

      const connection = new RTCPeerConnection({
        iceServers: config.iceServers,
        iceTransportPolicy: forceRelayRequested() ? 'relay' : 'all',
      });
      pc = connection;
      localStream.getTracks().forEach((track) => connection.addTrack(track, localStream));

      connection.ontrack = (event) => {
        const [stream] = event.streams;
        update({ remoteStream: stream ?? new MediaStream([event.track]) });
      };
      connection.onicecandidate = (event) => {
        if (!event.candidate) {
          return;
        }
        const init = event.candidate.toJSON();
        socket.emit('rtc:ice-candidate', {
          matchId,
          candidate: {
            candidate: init.candidate ?? '',
            sdpMid: init.sdpMid ?? null,
            sdpMLineIndex: init.sdpMLineIndex ?? null,
            usernameFragment: init.usernameFragment ?? null,
          },
        });
      };
      connection.onconnectionstatechange = () => {
        switch (connection.connectionState) {
          case 'connected':
            window.clearTimeout(failTimer);
            window.clearTimeout(disconnectTimer);
            update({ state: 'connected' });
            void reportTransport(connection);
            break;
          case 'disconnected':
            update({ state: 'reconnecting' });
            window.clearTimeout(disconnectTimer);
            disconnectTimer = window.setTimeout(handleFailure, appConfig.video.disconnectGraceMs);
            break;
          case 'failed':
            handleFailure();
            break;
          default:
            break;
        }
      };

      for (const run of deferred.splice(0)) {
        await run();
      }
      socket.emit('rtc:ready', { matchId });
      sendMediaState();
      maybeOffer();
      markFailedLater(appConfig.video.connectTimeoutMs);
    };

    void setup().catch(() => update({ state: 'failed' }));

    return () => {
      disposed = true;
      window.clearTimeout(failTimer);
      window.clearTimeout(disconnectTimer);
      socket.off('rtc:ready', handlers.ready);
      socket.off('rtc:offer', handlers.offer);
      socket.off('rtc:answer', handlers.answer);
      socket.off('rtc:ice-candidate', handlers.candidate);
      socket.off('rtc:media-state', handlers.mediaState);
      if (pc) {
        pc.ontrack = null;
        pc.onicecandidate = null;
        pc.onconnectionstatechange = null;
        pc.close();
      }
    };
  }, [getSocket, localStream, matchId, ready, role]);

  useEffect(() => {
    if (!ready || !matchId) {
      return;
    }
    getSocket()?.emit('rtc:media-state', { matchId, audio: audioEnabled, video: videoEnabled });
  }, [audioEnabled, getSocket, matchId, ready, videoEnabled]);

  const current = call.matchId === matchId && ready;
  return {
    callState: (!ready ? 'idle' : current ? call.state : 'connecting') as CallState,
    remoteStream: current ? call.remoteStream : null,
    remoteMedia: current ? call.remoteMedia : DEFAULT_REMOTE_MEDIA,
  };
}
