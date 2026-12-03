import { isIP } from 'node:net';
import { createRequire } from 'node:module';
import { env } from '../../config/env.js';

interface GeoLookup {
  lookup(ip: string): { country: string } | null;
}

const require = createRequire(import.meta.url);
let geo: GeoLookup | null = null;

function geoDatabase(): GeoLookup {
  geo ??= require('geoip-country') as GeoLookup;
  return geo;
}

export interface HandshakeLike {
  address: string;
  headers: Record<string, string | string[] | undefined>;
}

export interface CountryResolverOptions {
  trustProxy: boolean;
  trustCloudflare: boolean;
  lookup?: (ip: string) => string | null;
}

const MAX_IP_LENGTH = 64;
const NON_COUNTRY_CODES = new Set(['XX', 'T1', 'A1', 'A2', 'O1', 'EU', 'AP']);

function header(headers: HandshakeLike['headers'], name: string): string | undefined {
  const value = headers[name];
  return Array.isArray(value) ? value[value.length - 1] : value;
}

function normalizeIp(raw: string | undefined): string | null {
  if (!raw) {
    return null;
  }
  let ip = raw.trim().slice(0, MAX_IP_LENGTH);
  if (ip.startsWith('::ffff:') && isIP(ip.slice(7)) === 4) {
    ip = ip.slice(7);
  }
  return isIP(ip) === 0 ? null : ip;
}

export function clientIp(handshake: HandshakeLike, trustProxy: boolean): string | null {
  if (trustProxy) {
    const forwarded = header(handshake.headers, 'x-forwarded-for');
    const hops = forwarded?.split(',').map((hop) => hop.trim()).filter(Boolean) ?? [];
    const nearest = hops[hops.length - 1];
    const fromProxy = normalizeIp(nearest);
    if (fromProxy) {
      return fromProxy;
    }
  }
  return normalizeIp(handshake.address);
}

function validCountryCode(code: string | undefined): string | null {
  if (!code) {
    return null;
  }
  const upper = code.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(upper) && !NON_COUNTRY_CODES.has(upper) ? upper : null;
}

export function defaultLookup(ip: string): string | null {
  try {
    return validCountryCode(geoDatabase().lookup(ip)?.country);
  } catch {
    return null;
  }
}

export function createCountryResolver(options: CountryResolverOptions): (handshake: HandshakeLike) => string | null {
  const lookup = options.lookup ?? defaultLookup;
  return (handshake) => {
    if (options.trustCloudflare) {
      const fromCloudflare = validCountryCode(header(handshake.headers, 'cf-ipcountry'));
      if (fromCloudflare) {
        return fromCloudflare;
      }
    }
    const ip = clientIp(handshake, options.trustProxy);
    return ip ? lookup(ip) : null;
  };
}

export function countryResolverFromEnv(): (handshake: HandshakeLike) => string | null {
  return createCountryResolver({ trustProxy: env.TRUST_PROXY, trustCloudflare: env.TRUST_CF_HEADER });
}
