const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;

export interface RateLimitRule {
  windowMs: number;
  limit: number;
}

export interface RateLimitSettings {
  global: RateLimitRule;
  login: RateLimitRule;
  register: RateLimitRule;
  guest: RateLimitRule;
  adminLogin: RateLimitRule;
  account: RateLimitRule;
}

export function scaleRateLimits(settings: RateLimitSettings, multiplier: number): RateLimitSettings {
  const scaled = {} as RateLimitSettings;
  for (const key of Object.keys(settings) as Array<keyof RateLimitSettings>) {
    scaled[key] = { windowMs: settings[key].windowMs, limit: settings[key].limit * multiplier };
  }
  return scaled;
}

export const rateLimitSettings: RateLimitSettings = {
  global: { windowMs: 15 * MINUTE, limit: 300 },
  login: { windowMs: 15 * MINUTE, limit: 5 },
  register: { windowMs: HOUR, limit: 5 },
  guest: { windowMs: HOUR, limit: 120 },
  adminLogin: { windowMs: 15 * MINUTE, limit: 5 },
  account: { windowMs: 15 * MINUTE, limit: 20 },
};

export const appConfig = {
  apiPrefix: '/api/v1',
  http: {
    jsonBodyLimit: '16kb',
  },
  socket: {
    maxHttpBufferSize: 64 * 1024,
    pingIntervalMs: 25_000,
    pingTimeoutMs: 20_000,
    sweepIntervalMs: 30_000,
    pairIntervalMs: 2_000,
    adminSnapshotIntervalMs: 2_000,
  },
  database: {
    serverSelectionTimeoutMs: 5_000,
    retryDelayMs: 5_000,
  },
  auth: {
    tokenIssuer: 'stranger-chat',
    userSessionTtlSeconds: 7 * 24 * 60 * 60,
    adminSessionTtlSeconds: 8 * 60 * 60,
    guestTokenTtlSeconds: 12 * 60 * 60,
    cookies: {
      user: 'sc_session',
      admin: 'sc_admin',
    },
    lockout: {
      maxFailedAttempts: 10,
      lockDurationMs: 15 * MINUTE,
    },
  },
  shutdown: {
    forceExitAfterMs: 10_000,
  },
} as const;
