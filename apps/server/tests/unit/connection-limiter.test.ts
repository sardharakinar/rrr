import { describe, expect, it } from 'vitest';
import { ConnectionLimiter } from '../../src/realtime/middleware/connection-limiter.js';

describe('ConnectionLimiter', () => {
  it('caps concurrent connections per IP and frees slots on close', () => {
    const limiter = new ConnectionLimiter({ maxConcurrent: 2, maxPerMinute: 100 });
    const first = limiter.admit('203.0.113.1');
    const second = limiter.admit('203.0.113.1');
    if (!first.ok || !second.ok) throw new Error('expected admission');
    limiter.opened(first.key);
    limiter.opened(second.key);
    expect(limiter.admit('203.0.113.1')).toEqual({ ok: false, reason: 'too_many_open' });
    expect(limiter.admit('203.0.113.2').ok).toBe(true);
    limiter.closed(first.key);
    expect(limiter.admit('203.0.113.1').ok).toBe(true);
  });

  it('caps connection attempts per minute', () => {
    let now = 0;
    const limiter = new ConnectionLimiter({ maxConcurrent: 100, maxPerMinute: 3, now: () => now });
    expect([1, 2, 3].map(() => limiter.admit('198.51.100.7').ok)).toEqual([true, true, true]);
    expect(limiter.admit('198.51.100.7')).toEqual({ ok: false, reason: 'too_many_attempts' });
    now = 60_000;
    expect(limiter.admit('198.51.100.7').ok).toBe(true);
  });

  it('keys on a salted hash, never the raw IP, and prunes idle entries', () => {
    let now = 0;
    const limiter = new ConnectionLimiter({ maxConcurrent: 5, maxPerMinute: 5, now: () => now });
    const result = limiter.admit('198.51.100.7');
    expect(result.ok && result.key).not.toContain('198');
    expect(new ConnectionLimiter({ maxConcurrent: 1, maxPerMinute: 1 }).keyFor('198.51.100.7')).not.toBe(limiter.keyFor('198.51.100.7'));
    now = 61_000;
    limiter.prune();
    expect(limiter.size).toBe(0);
  });
});
