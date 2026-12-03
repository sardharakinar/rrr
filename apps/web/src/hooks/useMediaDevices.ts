'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  MEDIA_CONSTRAINTS,
  permissionStateFromError,
  type MediaDevicesController,
  type MediaPermissionState,
} from '@/lib/media/media.types';

function stopStream(stream: MediaStream | null): void {
  stream?.getTracks().forEach((track) => track.stop());
}

function isLive(stream: MediaStream | null): boolean {
  return stream !== null && stream.getTracks().some((track) => track.readyState === 'live');
}

export function useMediaDevices(): MediaDevicesController {
  const [permission, setPermission] = useState<MediaPermissionState>('unknown');
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [videoEnabled, setVideoEnabled] = useState(true);
  const requestId = useRef(0);
  const preferences = useRef({ audio: true, video: true });

  const requestAccess = useCallback(async () => {
    if (typeof window === 'undefined' || !window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setPermission('unsupported');
      return;
    }
    const id = ++requestId.current;
    setPermission('requesting');
    try {
      const acquired = await navigator.mediaDevices.getUserMedia(MEDIA_CONSTRAINTS);
      if (id !== requestId.current) {
        stopStream(acquired);
        return;
      }
      acquired.getAudioTracks().forEach((track) => {
        track.enabled = preferences.current.audio;
      });
      acquired.getVideoTracks().forEach((track) => {
        track.enabled = preferences.current.video;
      });
      acquired.getTracks().forEach((track) => {
        track.addEventListener('ended', () => {
          if (id === requestId.current && !isLive(acquired)) {
            setStream(null);
            setPermission('in-use');
          }
        });
      });
      setStream(acquired);
      setPermission('granted');
    } catch (error) {
      if (id === requestId.current) {
        setStream(null);
        setPermission(permissionStateFromError(error));
      }
    }
  }, []);

  useEffect(() => {
    if (!stream) {
      return;
    }
    if (!isLive(stream)) {
      queueMicrotask(() => {
        void requestAccess();
      });
      return;
    }
    return () => {
      stopStream(stream);
    };
  }, [stream, requestAccess]);

  useEffect(() => {
    let cancelled = false;
    const query = navigator.permissions?.query({ name: 'camera' as PermissionName });
    query
      ?.then((status) => {
        if (!cancelled && status.state === 'granted') {
          void requestAccess();
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      requestId.current += 1;
    };
  }, [requestAccess]);

  const toggleAudio = useCallback(() => {
    setAudioEnabled((current) => {
      const next = !current;
      preferences.current.audio = next;
      stream?.getAudioTracks().forEach((track) => {
        track.enabled = next;
      });
      return next;
    });
  }, [stream]);

  const toggleVideo = useCallback(() => {
    setVideoEnabled((current) => {
      const next = !current;
      preferences.current.video = next;
      stream?.getVideoTracks().forEach((track) => {
        track.enabled = next;
      });
      return next;
    });
  }, [stream]);

  return {
    permission,
    audioEnabled,
    videoEnabled,
    stream,
    requestAccess: () => {
      void requestAccess();
    },
    toggleAudio,
    toggleVideo,
  };
}
