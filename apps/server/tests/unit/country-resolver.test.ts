import { describe, expect, it } from 'vitest';
import { clientIp, createCountryResolver, defaultLookup } from '../../src/realtime/geo/country-resolver.js';

const hs = (address: string, headers: Record<string, string> = {}) => ({ address, headers });

describe('country resolver', () => {
  it('looks up public IPv4 and IPv6 addresses offline', () => {
    expect(defaultLookup('8.8.8.8')).toBe('US');
    expect(defaultLookup('49.36.0.1')).toBe('IN');
    expect(defaultLookup('2001:4860:4860::8888')).toBe('US');
  });

  it('returns null for private, loopback and malformed addresses', () => {
    const resolve = createCountryResolver({ trustProxy: false, trustCloudflare: false });
    expect(resolve(hs('127.0.0.1'))).toBeNull();
    expect(resolve(hs('192.168.1.10'))).toBeNull();
    expect(resolve(hs('::1'))).toBeNull();
    expect(resolve(hs('not-an-ip'))).toBeNull();
    expect(resolve(hs('1'.repeat(5000)))).toBeNull();
  });

  it('handles IPv4-mapped IPv6 socket addresses', () => {
    expect(clientIp(hs('::ffff:8.8.8.8'), false)).toBe('8.8.8.8');
  });

  it('ignores X-Forwarded-For unless the proxy is trusted, then uses the nearest hop', () => {
    const handshake = hs('10.0.0.5', { 'x-forwarded-for': '203.0.113.9, 49.36.0.1' });
    expect(clientIp(handshake, false)).toBe('10.0.0.5');
    expect(clientIp(handshake, true)).toBe('49.36.0.1');
    expect(createCountryResolver({ trustProxy: true, trustCloudflare: false })(handshake)).toBe('IN');
  });

  it('only honours CF-IPCountry when explicitly trusted, and rejects non-country codes', () => {
    const spoofed = hs('8.8.8.8', { 'cf-ipcountry': 'FR' });
    expect(createCountryResolver({ trustProxy: false, trustCloudflare: false })(spoofed)).toBe('US');
    expect(createCountryResolver({ trustProxy: false, trustCloudflare: true })(spoofed)).toBe('FR');
    expect(createCountryResolver({ trustProxy: false, trustCloudflare: true })(hs('8.8.8.8', { 'cf-ipcountry': 'XX' }))).toBe('US');
    expect(createCountryResolver({ trustProxy: false, trustCloudflare: true })(hs('127.0.0.1', { 'cf-ipcountry': 'T1' }))).toBeNull();
  });
});
