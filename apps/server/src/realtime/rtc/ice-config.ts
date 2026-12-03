import { createHmac, randomBytes } from 'node:crypto';
import { env } from '../../config/env.js';
import type { IceServerConfig, RtcConfigResult } from '../../shared/index.js';

export interface IceConfigSource {
  stunUrls: string[];
  turnUrls: string[];
  turnSecret?: string | undefined;
  turnUsername?: string | undefined;
  turnCredential?: string | undefined;
  ttlSeconds: number;
  now?: () => number;
}

export function turnRestCredentials(secret: string, ttlSeconds: number, now: number): { username: string; credential: string; expiresAt: Date } {
  const expiry = Math.floor(now / 1000) + ttlSeconds;
  const username = `${expiry}:${randomBytes(8).toString('hex')}`;
  const credential = createHmac('sha1', secret).update(username).digest('base64');
  return { username, credential, expiresAt: new Date(expiry * 1000) };
}

export function buildIceConfig(source: IceConfigSource): RtcConfigResult {
  const iceServers: IceServerConfig[] = [];
  if (source.stunUrls.length > 0) {
    iceServers.push({ urls: source.stunUrls });
  }
  let expiresAt: string | null = null;
  if (source.turnUrls.length > 0) {
    if (source.turnSecret) {
      const minted = turnRestCredentials(source.turnSecret, source.ttlSeconds, (source.now ?? Date.now)());
      iceServers.push({ urls: source.turnUrls, username: minted.username, credential: minted.credential });
      expiresAt = minted.expiresAt.toISOString();
    } else if (source.turnUsername && source.turnCredential) {
      iceServers.push({ urls: source.turnUrls, username: source.turnUsername, credential: source.turnCredential });
    }
  }
  return { iceServers, expiresAt };
}

export function iceConfigFromEnv(): RtcConfigResult {
  return buildIceConfig({
    stunUrls: env.STUN_URLS,
    turnUrls: env.TURN_URLS,
    turnSecret: env.TURN_SECRET,
    turnUsername: env.TURN_USERNAME,
    turnCredential: env.TURN_CREDENTIAL,
    ttlSeconds: env.TURN_CREDENTIAL_TTL_SECONDS,
  });
}
