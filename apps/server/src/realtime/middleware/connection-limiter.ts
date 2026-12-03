import { createHash, randomBytes } from 'node:crypto';

export interface ConnectionLimiterOptions {
  maxConcurrent: number;
  maxPerMinute: number;
  now?: () => number;
}

interface Entry {
  active: number;
  windowStart: number;
  attempts: number;
}

export type AdmitResult = { ok: true; key: string } | { ok: false; reason: 'too_many_open' | 'too_many_attempts' };

const WINDOW_MS = 60_000;

export class ConnectionLimiter {
  private readonly entries = new Map<string, Entry>();
  private readonly salt = randomBytes(16);
  private readonly now: () => number;

  constructor(private readonly options: ConnectionLimiterOptions) {
    this.now = options.now ?? Date.now;
  }

  keyFor(ip: string | null): string {
    return createHash('sha256').update(this.salt).update(ip ?? 'unknown').digest('base64url').slice(0, 22);
  }

  admit(ip: string | null): AdmitResult {
    const key = this.keyFor(ip);
    const now = this.now();
    const entry = this.entries.get(key) ?? { active: 0, windowStart: now, attempts: 0 };
    if (now - entry.windowStart >= WINDOW_MS) {
      entry.windowStart = now;
      entry.attempts = 0;
    }
    entry.attempts += 1;
    this.entries.set(key, entry);
    if (entry.attempts > this.options.maxPerMinute) {
      return { ok: false, reason: 'too_many_attempts' };
    }
    if (entry.active >= this.options.maxConcurrent) {
      return { ok: false, reason: 'too_many_open' };
    }
    return { ok: true, key };
  }

  opened(key: string): void {
    const entry = this.entries.get(key);
    if (entry) {
      entry.active += 1;
    }
  }

  closed(key: string): void {
    const entry = this.entries.get(key);
    if (entry && entry.active > 0) {
      entry.active -= 1;
    }
  }

  prune(): void {
    const now = this.now();
    for (const [key, entry] of this.entries) {
      if (entry.active === 0 && now - entry.windowStart >= WINDOW_MS) {
        this.entries.delete(key);
      }
    }
  }

  get size(): number {
    return this.entries.size;
  }
}
