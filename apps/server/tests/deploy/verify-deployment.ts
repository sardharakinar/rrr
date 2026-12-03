import { parseArgs } from 'node:util';
import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, RtcConfigResult, ServerToClientEvents } from '../../src/shared/index.js';
import { parseIceUrl, stunBinding, turnAllocate } from './turn-client.js';

const { values } = parseArgs({
  options: {
    web: { type: 'string' },
    api: { type: 'string' },
    'skip-turn': { type: 'boolean', default: false },
  },
});

if (!values.web || !values.api) {
  console.error('Usage: npm run verify:deploy -- --web https://example.com --api https://api.example.com');
  process.exit(2);
}

const WEB = values.web.replace(/\/$/, '');
const API_ORIGIN = values.api.replace(/\/$/, '');
const API = `${API_ORIGIN}/api/v1`;
const HTTPS = WEB.startsWith('https://');

type Outcome = 'pass' | 'fail' | 'warn';
const results: Array<{ outcome: Outcome; name: string; detail: string }> = [];

function record(outcome: Outcome, name: string, detail = ''): void {
  results.push({ outcome, name, detail });
  const icon = outcome === 'pass' ? 'PASS' : outcome === 'warn' ? 'WARN' : 'FAIL';
  console.log(`${icon}  ${name}${detail ? `  (${detail})` : ''}`);
}

async function check(name: string, fn: () => Promise<string | void>): Promise<void> {
  try {
    const detail = await fn();
    record('pass', name, detail ?? '');
  } catch (error) {
    record('fail', name, error instanceof Error ? error.message : String(error));
  }
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

async function main(): Promise<void> {
  console.log(`Verifying web ${WEB} and API ${API_ORIGIN}\n`);

  await check('Web serves the landing page', async () => {
    const response = await fetch(`${WEB}/`);
    assert(response.status === 200, `status ${response.status}`);
  });

  await check('Web security headers', async () => {
    const headers = (await fetch(`${WEB}/`)).headers;
    const csp = headers.get('content-security-policy') ?? '';
    assert(csp.includes("frame-ancestors 'none'"), 'CSP missing frame-ancestors');
    assert(csp.includes(API_ORIGIN.replace(/^https?:\/\//, '')), 'CSP connect-src does not allow the API origin');
    assert(!csp.includes('unsafe-eval'), 'CSP allows unsafe-eval (development build deployed?)');
    assert(headers.get('x-frame-options') === 'DENY', 'X-Frame-Options missing');
    assert(headers.get('x-content-type-options') === 'nosniff', 'nosniff missing');
    assert(!headers.get('x-powered-by'), 'X-Powered-By present');
    if (HTTPS) {
      assert(headers.get('strict-transport-security'), 'HSTS missing');
    }
  });

  await check('SEO: canonical URL, robots.txt and sitemap use the public web address', async () => {
    const origin = new URL(WEB).origin;
    const html = await (await fetch(`${WEB}/`)).text();
    const canonical = html.split('<link rel="canonical" href="')[1]?.split('"')[0] ?? '';
    assert(canonical, 'landing page has no canonical link');
    assert(new URL(canonical).origin === origin, `canonical points to ${canonical}`);
    assert(!html.includes('localhost') && !html.includes('127.0.0.1'), 'landing page mentions localhost');
    const robots = await fetch(`${WEB}/robots.txt`);
    assert(robots.status === 200, `robots.txt status ${robots.status}`);
    const robotsText = await robots.text();
    assert(robotsText.includes(`Sitemap: ${origin}/sitemap.xml`), 'robots.txt does not point to the sitemap on this host');
    assert(robotsText.includes('Disallow: /admin'), 'robots.txt does not block /admin');
    const sitemap = await fetch(`${WEB}/sitemap.xml`);
    assert(sitemap.status === 200, `sitemap.xml status ${sitemap.status}`);
    const urls = (await sitemap.text())
      .split('<loc>')
      .slice(1)
      .map((chunk) => chunk.split('</loc>')[0] ?? '');
    assert(urls.length > 0, 'sitemap is empty');
    const foreign = urls.filter((url) => new URL(url).origin !== origin);
    assert(foreign.length === 0, `sitemap has URLs on another host: ${foreign.join(', ')}`);
    return `${urls.length} sitemap URLs`;
  });

  await check('SEO: private pages and the API are not indexable', async () => {
    const admin = await fetch(`${WEB}/admin/login`);
    assert((admin.headers.get('x-robots-tag') ?? '').includes('noindex'), '/admin/login has no X-Robots-Tag noindex');
    const api = await fetch(`${API}/health`);
    assert((api.headers.get('x-robots-tag') ?? '').includes('noindex'), 'API has no X-Robots-Tag noindex');
  });

  if (!HTTPS) {
    record('warn', 'HTTPS', 'web URL is not https; production must use HTTPS');
  }

  await check('API health and database', async () => {
    const response = await fetch(`${API}/health`);
    const body = (await response.json()) as { data?: { database?: string } };
    assert(response.status === 200, `status ${response.status}`);
    assert(body.data?.database === 'connected', `database is ${body.data?.database ?? 'unknown'}`);
  });

  await check('API rejects state-changing requests from foreign origins', async () => {
    const foreign = await fetch(`${API}/auth/guest`, { method: 'POST', headers: { Origin: 'https://evil.example' } });
    assert(foreign.status === 403, `foreign origin got ${foreign.status}`);
    const preflight = await fetch(`${API}/auth/login`, {
      method: 'OPTIONS',
      headers: { Origin: 'https://evil.example', 'Access-Control-Request-Method': 'POST' },
    });
    assert(!preflight.headers.get('access-control-allow-origin'), 'CORS allowed a foreign origin');
  });

  await check('API CORS allows the web origin', async () => {
    const preflight = await fetch(`${API}/auth/login`, {
      method: 'OPTIONS',
      headers: { Origin: WEB, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' },
    });
    assert(preflight.headers.get('access-control-allow-origin') === WEB, 'web origin not allowed by CORS');
    assert(preflight.headers.get('access-control-allow-credentials') === 'true', 'credentials not allowed');
  });

  await check('Session cookie flags', async () => {
    const response = await fetch(`${API}/auth/logout`, { method: 'POST', headers: { Origin: WEB } });
    const cookie = response.headers.get('set-cookie') ?? '';
    assert(/HttpOnly/i.test(cookie), 'cookie not HttpOnly');
    assert(/SameSite=Lax/i.test(cookie), 'cookie not SameSite=Lax');
    assert(/Secure/i.test(cookie), 'cookie not Secure (NODE_ENV not production?)');
    const domain = /Domain=([^;]+)/i.exec(cookie)?.[1];
    return domain ? `domain ${domain}` : 'host-only cookie';
  });

  let guestToken = '';
  await check('Guest token issued', async () => {
    const response = await fetch(`${API}/auth/guest`, { method: 'POST', headers: { Origin: WEB } });
    const body = (await response.json()) as { data?: { guestToken?: string } };
    assert(response.status === 201 && body.data?.guestToken, `status ${response.status}`);
    guestToken = body.data.guestToken;
  });

  let rtc: RtcConfigResult | null = null;
  await check('WebSocket connection, session and ICE configuration', async () => {
    const typed: Socket<ServerToClientEvents, ClientToServerEvents> = io(API_ORIGIN, {
      transports: ['websocket'],
      reconnection: false,
      forceNew: true,
      extraHeaders: { Origin: WEB },
      auth: { guestToken },
    });
    try {
      const ready = await new Promise<{ identityType: string; country: string | null }>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('no session:ready within 8 s')), 8000);
        typed.once('session:ready', (event) => {
          clearTimeout(timer);
          resolve(event);
        });
        typed.once('connect_error', (error) => {
          clearTimeout(timer);
          reject(error);
        });
      });
      const ack = await typed.timeout(5000).emitWithAck('rtc:config');
      assert(ack.ok, 'rtc:config failed');
      rtc = ack.data;
      return `identity ${ready.identityType}, your country ${ready.country ?? 'unknown'}`;
    } finally {
      typed.disconnect();
    }
  });

  await check('WebSocket rejects foreign origins', async () => {
    const socket = io(API_ORIGIN, {
      transports: ['websocket'],
      reconnection: false,
      forceNew: true,
      extraHeaders: { Origin: 'https://evil.example' },
      auth: { guestToken },
    });
    const outcome = await new Promise<string>((resolve) => {
      const timer = setTimeout(() => resolve('timeout'), 6000);
      socket.once('connect', () => {
        clearTimeout(timer);
        resolve('connected');
      });
      socket.once('connect_error', () => {
        clearTimeout(timer);
        resolve('rejected');
      });
    });
    socket.disconnect();
    assert(outcome === 'rejected', `foreign origin was ${outcome}`);
  });

  if (!values['skip-turn']) {
    const config = rtc as RtcConfigResult | null;
    const servers = config?.iceServers ?? [];
    const stun = servers.flatMap((server) => server.urls).find((url) => url.startsWith('stun:'));
    const turnServer = servers.find((server) => server.urls.some((url) => url.startsWith('turn:')) && server.username);

    if (stun) {
      await check(`STUN binding (${stun})`, async () => {
        const target = parseIceUrl(stun);
        assert(target, 'cannot parse STUN URL');
        const result = await stunBinding(target.host, target.port);
        return `server sees you as ${result.mappedAddress}`;
      });
    } else {
      record('warn', 'STUN', 'no STUN server configured');
    }

    if (turnServer?.username && turnServer.credential) {
      const udp = turnServer.urls.map(parseIceUrl).find((target) => target && target.scheme === 'turn' && target.transport === 'udp');
      if (udp) {
        await check(`TURN allocation with server-issued credentials (${udp.host}:${udp.port}/udp)`, async () => {
          const result = await turnAllocate(udp.host, udp.port, turnServer.username ?? '', turnServer.credential ?? '');
          return `relay ${result.relayedAddress}, realm ${result.realm}, credentials ${config?.expiresAt ? `expire ${config.expiresAt}` : 'static'}`;
        });
      } else {
        record('warn', 'TURN', 'no turn:...?transport=udp URL to test');
      }
      const hasTls = turnServer.urls.some((url) => url.startsWith('turns:'));
      if (!hasTls) {
        record('warn', 'TURN over TLS', 'no turns: URL; strict networks may block UDP and plain TCP');
      }
    } else {
      record('warn', 'TURN', 'no TURN server configured; some users will not be able to connect video');
    }
  }

  const failed = results.filter((result) => result.outcome === 'fail').length;
  const warned = results.filter((result) => result.outcome === 'warn').length;
  console.log(`\n${results.length - failed - warned} passed, ${warned} warnings, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
}

void main();
