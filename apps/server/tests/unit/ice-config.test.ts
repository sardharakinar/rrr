import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { buildIceConfig } from '../../src/realtime/rtc/ice-config.js';

const base = { stunUrls: ['stun:stun.example.com:3478'], turnUrls: [], ttlSeconds: 3600 };

describe('buildIceConfig', () => {
  it('returns STUN only when no TURN is configured', () => {
    expect(buildIceConfig(base)).toEqual({ iceServers: [{ urls: ['stun:stun.example.com:3478'] }], expiresAt: null });
  });

  it('passes static TURN credentials through', () => {
    const config = buildIceConfig({ ...base, turnUrls: ['turn:t.example.com:3478'], turnUsername: 'u', turnCredential: 'p' });
    expect(config.iceServers[1]).toEqual({ urls: ['turn:t.example.com:3478'], username: 'u', credential: 'p' });
    expect(config.expiresAt).toBeNull();
  });

  it('mints coturn REST credentials (use-auth-secret) that expire after the TTL', () => {
    const secret = 'a-very-long-shared-secret-for-coturn-tests';
    const now = Date.UTC(2026, 11, 3, 12, 0, 0);
    const config = buildIceConfig({ ...base, turnUrls: ['turns:t.example.com:443'], turnSecret: secret, now: () => now });
    const turn = config.iceServers[1];

    const [expiry, random] = (turn?.username ?? '').split(':');
    expect(Number(expiry)).toBe(now / 1000 + 3600);
    expect(random).toMatch(/^[0-9a-f]{16}$/);
    expect(turn?.credential).toBe(createHmac('sha1', secret).update(turn?.username ?? '').digest('base64'));
    expect(config.expiresAt).toBe(new Date((now / 1000 + 3600) * 1000).toISOString());
    expect(JSON.stringify(config)).not.toContain(secret);
  });

  it('issues a different username every time', () => {
    const input = { ...base, turnUrls: ['turn:t.example.com'], turnSecret: 'x'.repeat(40) };
    expect(buildIceConfig(input).iceServers[1]?.username).not.toBe(buildIceConfig(input).iceServers[1]?.username);
  });
});
