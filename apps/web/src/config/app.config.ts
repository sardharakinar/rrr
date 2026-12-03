export const appConfig = {
  name: 'Stranger Chat',
  minimumAge: 18,
  requests: {
    timeoutMs: 8_000,
  },
  socket: {
    ackTimeoutMs: 5_000,
  },
  chat: {
    typingThrottleMs: 2_000,
    typingIdleMs: 3_000,
    strangerTypingTimeoutMs: 5_000,
  },
  video: {
    maxVideoBitrateKbps: 1_500,
    connectTimeoutMs: 20_000,
    iceRestartTimeoutMs: 15_000,
    disconnectGraceMs: 5_000,
  },
  admin: {
    liveRefreshIntervalMs: 2_000,
  },
  ads: {
    enabled: false,
    slots: {
      header: false,
      belowStage: false,
      sidebar: false,
      footer: false,
    },
  },
} as const;

export type AdSlotPosition = keyof typeof appConfig.ads.slots;
