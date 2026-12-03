export type MediaPermissionState =
  | 'unknown'
  | 'requesting'
  | 'granted'
  | 'denied'
  | 'no-device'
  | 'in-use'
  | 'unsupported';

export interface MediaControlsState {
  permission: MediaPermissionState;
  audioEnabled: boolean;
  videoEnabled: boolean;
  stream: MediaStream | null;
}

export interface MediaControlsActions {
  requestAccess: () => void;
  toggleAudio: () => void;
  toggleVideo: () => void;
}

export type MediaDevicesController = MediaControlsState & MediaControlsActions;

export const PERMISSION_MESSAGES: Record<Exclude<MediaPermissionState, 'granted'>, { title: string; description: string }> = {
  unknown: {
    title: 'Camera and microphone required',
    description: 'Video chat needs access to your camera and microphone. Your browser will ask for permission.',
  },
  requesting: {
    title: 'Waiting for permission…',
    description: 'Please allow camera and microphone access in the browser prompt.',
  },
  denied: {
    title: 'Access was blocked',
    description:
      'Camera or microphone access was denied. Allow it from the camera icon in your address bar, then try again. Text chat still works without them.',
  },
  'no-device': {
    title: 'No camera or microphone found',
    description: 'Connect a camera and microphone to use video chat, or switch to text chat.',
  },
  'in-use': {
    title: 'Camera is busy',
    description: 'Another app or tab is using your camera or microphone. Close it and try again.',
  },
  unsupported: {
    title: 'Video chat not supported',
    description: 'Your browser does not support video calls. Try the latest Chrome, Firefox, Safari or Edge.',
  },
};

export const MEDIA_CONSTRAINTS: MediaStreamConstraints = {
  video: {
    width: { ideal: 1280 },
    height: { ideal: 720 },
    frameRate: { ideal: 30, max: 30 },
    facingMode: 'user',
  },
  audio: {
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
  },
};

export function permissionStateFromError(error: unknown): MediaPermissionState {
  const name = error instanceof DOMException || error instanceof Error ? error.name : '';
  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
    case 'PermissionDeniedError':
      return 'denied';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
    case 'OverconstrainedError':
      return 'no-device';
    case 'NotReadableError':
    case 'TrackStartError':
    case 'AbortError':
      return 'in-use';
    case 'TypeError':
      return 'unsupported';
    default:
      return 'denied';
  }
}
