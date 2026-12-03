import { createServer, type Server as HttpServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { io as createClient, type Socket as ClientSocket } from 'socket.io-client';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { createRealtime, type Realtime } from '../../src/realtime/io.js';
import type {
  ClientToServerEvents,
  MatchEndedEvent,
  MatchFoundEvent,
  ServerToClientEvents,
} from '../../src/shared/index.js';
import { signGuestToken } from '../../src/utils/tokens.js';
import { agentFor, createTestApp, ORIGIN, setCookieHeader, validUser } from '../helpers/http.js';
import { clearTestDb, startTestDb, stopTestDb } from '../helpers/test-db.js';

type Client = ClientSocket<ServerToClientEvents, ClientToServerEvents>;

let httpServer: HttpServer;
let realtime: Realtime;
let url: string;
const clients: Client[] = [];

beforeAll(async () => {
  await startTestDb();
  httpServer = createServer(createTestApp());
  realtime = createRealtime(httpServer, {
    matchmaking: { joinCooldownMs: 0, rematchAvoidMs: 0 },
    pairIntervalMs: 60_000,
    connectionLimits: { maxConcurrent: 1000, maxPerMinute: 10_000 },
    getIceConfig: () => ({ iceServers: [{ urls: ['stun:stun.test:3478'] }], expiresAt: null }),
  });
  await new Promise<void>((resolve) => httpServer.listen(0, resolve));
  url = `http://localhost:${(httpServer.address() as AddressInfo).port}`;
});

afterEach(async () => {
  for (const client of clients.splice(0)) {
    client.disconnect();
  }
  await clearTestDb();
  await new Promise((resolve) => setTimeout(resolve, 50));
});

afterAll(async () => {
  await realtime.close();
  await stopTestDb();
});

interface ConnectOptions {
  guest?: boolean;
  cookie?: string;
  origin?: string | null;
}

function openClient(options: ConnectOptions = { guest: true }): Client {
  const headers: Record<string, string> = {};
  if (options.origin !== null) {
    headers.Origin = options.origin ?? ORIGIN;
  }
  if (options.cookie) {
    headers.Cookie = options.cookie;
  }
  const client: Client = createClient(url, {
    transports: ['websocket'],
    reconnection: false,
    extraHeaders: headers,
    auth: options.guest ? { guestToken: signGuestToken().token } : {},
  });
  clients.push(client);
  return client;
}

function connected(client: Client): Promise<Client> {
  return new Promise((resolve, reject) => {
    client.once('connect', () => resolve(client));
    client.once('connect_error', reject);
  });
}

async function guest(): Promise<Client> {
  return connected(openClient({ guest: true }));
}

function nextEvent<E extends keyof ServerToClientEvents>(
  client: Client,
  event: E,
  timeoutMs = 3000,
): Promise<Parameters<ServerToClientEvents[E]>[0]> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${event}`)), timeoutMs);
    const handler = ((payload: Parameters<ServerToClientEvents[E]>[0]) => {
      clearTimeout(timer);
      resolve(payload);
    }) as unknown as ServerToClientEvents[E];
    (client as unknown as { once: (name: string, fn: unknown) => void }).once(event, handler);
  });
}

async function pair(
  mode: 'text' | 'video' = 'text',
): Promise<{ a: Client; b: Client; matchA: MatchFoundEvent; matchB: MatchFoundEvent }> {
  const a = await guest();
  const b = await guest();
  const foundA = nextEvent(a, 'match:found');
  const foundB = nextEvent(b, 'match:found');
  expect((await a.emitWithAck('queue:join', { mode, mediaReady: true })).ok).toBe(true);
  expect((await b.emitWithAck('queue:join', { mode, mediaReady: true })).ok).toBe(true);
  return { a, b, matchA: (await foundA) as MatchFoundEvent, matchB: (await foundB) as MatchFoundEvent };
}

describe('socket connection security', () => {
  it('rejects connections without credentials', async () => {
    await expect(connected(openClient({}))).rejects.toThrow('UNAUTHORIZED');
  });

  it('rejects a forged guest token', async () => {
    const client: Client = createClient(url, {
      transports: ['websocket'],
      reconnection: false,
      extraHeaders: { Origin: ORIGIN },
      auth: { guestToken: `${signGuestToken().token}x` },
    });
    clients.push(client);
    await expect(connected(client)).rejects.toThrow('UNAUTHORIZED');
  });

  it('rejects a foreign Origin (cross-site WebSocket hijacking)', async () => {
    await expect(connected(openClient({ guest: true, origin: 'https://evil.example' }))).rejects.toThrow();
  });

  it('accepts a guest and announces the session', async () => {
    const client = openClient({ guest: true });
    const ready = nextEvent(client, 'session:ready');
    await connected(client);
    expect(await ready).toEqual({ identityType: 'guest', country: null });
  });

  it('accepts a logged-in user by cookie without a guest token', async () => {
    const http = agentFor(createTestApp());
    const res = await http.post('/auth/register', validUser);
    const cookie = setCookieHeader(res).find((value) => value.startsWith('sc_session='))?.split(';')[0] ?? '';

    const client = openClient({ cookie });
    const ready = nextEvent(client, 'session:ready');
    await connected(client);
    expect(await ready).toMatchObject({ identityType: 'user' });
  });
});

describe('matchmaking over sockets', () => {
  it('pairs two guests with complementary roles and the same matchId', async () => {
    const { matchA, matchB } = await pair();
    expect(matchA.matchId).toBe(matchB.matchId);
    expect(new Set([matchA.role, matchB.role])).toEqual(new Set(['initiator', 'receiver']));
    expect(matchA.mode).toBe('text');
  });

  it('Next notifies the partner and puts the caller back in the queue', async () => {
    const { a, b, matchA } = await pair();
    const ended = nextEvent(b, 'match:ended');
    const searching = nextEvent(a, 'queue:searching');

    const ack = await a.emitWithAck('chat:next');
    expect(ack).toEqual({ ok: true, data: { state: 'searching' } });
    expect(await ended).toEqual({ matchId: matchA.matchId, reason: 'partner_next' });
    expect(await searching).toEqual({ mode: 'text' });
  });

  it('Stop notifies the partner', async () => {
    const { a, b, matchA } = await pair();
    const ended = nextEvent(b, 'match:ended');
    expect(await a.emitWithAck('chat:stop')).toEqual({ ok: true, data: { state: 'idle' } });
    expect(await ended).toEqual({ matchId: matchA.matchId, reason: 'partner_stop' });
  });

  it('disconnecting notifies the partner', async () => {
    const { a, b, matchA } = await pair();
    const ended = nextEvent(b, 'match:ended');
    a.disconnect();
    expect((await ended) as MatchEndedEvent).toEqual({ matchId: matchA.matchId, reason: 'partner_disconnected' });
  });

  it('validates payloads and requires media for video', async () => {
    const client = await guest();
    const bad = await client.emitWithAck('queue:join', { mode: 'audio' } as never);
    expect(bad).toMatchObject({ ok: false, error: { code: 'VALIDATION_ERROR' } });

    const video = await client.emitWithAck('queue:join', { mode: 'video' });
    expect(video).toMatchObject({ ok: false, error: { code: 'MEDIA_REQUIRED' } });
  });

  it('blocks a second tab of the same user and supports takeover', async () => {
    const http = agentFor(createTestApp());
    const res = await http.post('/auth/register', validUser);
    const cookie = setCookieHeader(res).find((value) => value.startsWith('sc_session='))?.split(';')[0] ?? '';
    const tab1 = await connected(openClient({ cookie }));
    const tab2 = await connected(openClient({ cookie }));

    expect((await tab1.emitWithAck('queue:join', { mode: 'text' })).ok).toBe(true);
    const blocked = await tab2.emitWithAck('queue:join', { mode: 'text' });
    expect(blocked).toMatchObject({ ok: false, error: { code: 'SESSION_ACTIVE_ELSEWHERE' } });

    const replaced = nextEvent(tab1, 'session:replaced');
    const takeover = await tab2.emitWithAck('queue:join', { mode: 'text', takeover: true });
    expect(takeover).toEqual({ ok: true, data: { state: 'searching' } });
    await replaced;
  });

  it('rate limits rapid queue actions', async () => {
    const client = await guest();
    const results = await Promise.all(Array.from({ length: 10 }, () => client.emitWithAck('chat:stop')));
    const limited = results.filter((result) => !result.ok && result.error.code === 'RATE_LIMITED');
    expect(limited.length).toBeGreaterThan(0);
  });

  it('pairs 100 concurrent clients into 50 unique matches with no double matching', async () => {
    const all = await Promise.all(Array.from({ length: 100 }, () => guest()));
    const received = new Map<string, MatchFoundEvent[]>();
    for (const client of all) {
      received.set(client.id ?? '', []);
      client.on('match:found', (event) => received.get(client.id ?? '')?.push(event));
    }

    const acks = await Promise.all(all.map((client) => client.emitWithAck('queue:join', { mode: 'text' })));
    expect(acks.every((ack) => ack.ok)).toBe(true);
    await new Promise((resolve) => setTimeout(resolve, 300));

    const perClient = [...received.values()];
    expect(perClient.every((events) => events.length === 1)).toBe(true);
    const matchIds = new Map<string, number>();
    for (const events of perClient) {
      const id = events[0]?.matchId ?? '';
      matchIds.set(id, (matchIds.get(id) ?? 0) + 1);
    }
    expect(matchIds.size).toBe(50);
    expect([...matchIds.values()].every((count) => count === 2)).toBe(true);
    expect(realtime.matchmaking.queueSize('text')).toBe(0);
  });

  it('cleans up server state when every client disconnects', async () => {
    const { a, b } = await pair();
    a.disconnect();
    b.disconnect();
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(realtime.matchmaking.matchesSnapshot()).toHaveLength(0);
    expect(realtime.matchmaking.sessionsSnapshot().filter((session) => session.socketId === a.id || session.socketId === b.id)).toHaveLength(0);
  });

  it('still answers system:ping', async () => {
    const client = await guest();
    const response = await client.emitWithAck('system:ping');
    expect(response.ok).toBe(true);
  });
});

describe('text chat', () => {
  it('relays messages both ways with a server id and timestamp', async () => {
    const { a, b } = await pair();
    const received = nextEvent(b, 'chat:message');
    const ack = await a.emitWithAck('chat:message', { text: '  hello there  ' });

    expect(ack.ok).toBe(true);
    const event = await received;
    expect(event).toMatchObject({ text: 'hello there' });
    if (ack.ok) {
      expect(event.id).toBe(ack.data.id);
      expect(Number.isNaN(Date.parse(ack.data.at))).toBe(false);
    }

    const back = nextEvent(a, 'chat:message');
    await b.emitWithAck('chat:message', { text: 'hi!' });
    expect((await back).text).toBe('hi!');
  });

  it('never delivers to anyone but the current partner', async () => {
    const { a, b } = await pair();
    const outsider = await guest();
    let leaked = false;
    outsider.on('chat:message', () => {
      leaked = true;
    });
    await a.emitWithAck('chat:message', { text: 'private' });
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(leaked).toBe(false);

    const ended = nextEvent(b, 'match:ended');
    await a.emitWithAck('chat:next');
    await ended;
    let leakedToOld = false;
    b.on('chat:message', () => {
      leakedToOld = true;
    });
    const afterNext = await a.emitWithAck('chat:message', { text: 'after next' });
    expect(afterNext).toMatchObject({ ok: false, error: { code: 'INVALID_STATE' } });
    await new Promise((resolve) => setTimeout(resolve, 150));
    expect(leakedToOld).toBe(false);
  });

  it('rejects empty, whitespace-only and oversized messages', async () => {
    const { a } = await pair();
    expect(await a.emitWithAck('chat:message', { text: '' })).toMatchObject({ ok: false, error: { code: 'VALIDATION_ERROR' } });
    expect(await a.emitWithAck('chat:message', { text: '   ' })).toMatchObject({ ok: false, error: { code: 'VALIDATION_ERROR' } });
    expect(await a.emitWithAck('chat:message', { text: 'x'.repeat(1001) })).toMatchObject({ ok: false });
    expect((await a.emitWithAck('chat:message', { text: 'x'.repeat(1000) })).ok).toBe(true);
  });

  it('rejects messages when not matched', async () => {
    const client = await guest();
    expect(await client.emitWithAck('chat:message', { text: 'hello?' })).toMatchObject({
      ok: false,
      error: { code: 'INVALID_STATE' },
    });
  });

  it('relays the typing indicator without an ack', async () => {
    const { a, b } = await pair();
    const typing = nextEvent(b, 'chat:typing');
    a.emit('chat:typing', { isTyping: true });
    expect(await typing).toEqual({ isTyping: true });
  });

  it('accepts a report during the chat and stores no message content', async () => {
    const { a, matchA } = await pair();
    await a.emitWithAck('chat:message', { text: 'secret words' });
    const ack = await a.emitWithAck('report:submit', { matchId: matchA.matchId, reason: 'harassment', details: 'was rude' });

    expect(ack.ok).toBe(true);
    const stored = realtime.reports.list();
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatchObject({ reason: 'harassment', details: 'was rude', mode: 'text', status: 'open' });
    expect(JSON.stringify(stored)).not.toContain('secret words');
  });

  it('accepts a report shortly after the partner leaves, but only once', async () => {
    const { a, b, matchA } = await pair();
    const ended = nextEvent(a, 'match:ended');
    b.disconnect();
    await ended;

    const first = await a.emitWithAck('report:submit', { matchId: matchA.matchId, reason: 'spam_scam' });
    expect(first.ok).toBe(true);
    const second = await a.emitWithAck('report:submit', { matchId: matchA.matchId, reason: 'other' });
    expect(second).toMatchObject({ ok: false, error: { code: 'INVALID_STATE' } });
  });

  it('rejects reports for matches the reporter was not part of', async () => {
    const { matchA } = await pair();
    const outsider = await guest();
    const res = await outsider.emitWithAck('report:submit', { matchId: matchA.matchId, reason: 'other' });
    expect(res).toMatchObject({ ok: false, error: { code: 'INVALID_STATE' } });
    const bogus = await outsider.emitWithAck('report:submit', { matchId: 'x', reason: 'not-a-reason' } as never);
    expect(bogus).toMatchObject({ ok: false, error: { code: 'VALIDATION_ERROR' } });
  });

  it('never writes chats or reports to MongoDB', async () => {
    const { a, matchA } = await pair();
    await a.emitWithAck('chat:message', { text: 'ephemeral' });
    await a.emitWithAck('report:submit', { matchId: matchA.matchId, reason: 'other' });
    const { default: mongoose } = await import('mongoose');
    const names = (await mongoose.connection.db?.listCollections().toArray())?.map((collection) => collection.name) ?? [];
    expect(names.filter((name) => name !== 'users')).toEqual([]);
  });
});

describe('WebRTC signaling', () => {
  function roles(pairResult: Awaited<ReturnType<typeof pair>>) {
    return pairResult.matchA.role === 'initiator'
      ? { initiator: pairResult.a, receiver: pairResult.b, matchId: pairResult.matchA.matchId }
      : { initiator: pairResult.b, receiver: pairResult.a, matchId: pairResult.matchA.matchId };
  }

  async function silent(client: Client, event: keyof ServerToClientEvents, ms = 200): Promise<boolean> {
    let received = false;
    (client as unknown as { on: (name: string, fn: () => void) => void }).on(event, () => {
      received = true;
    });
    await new Promise((resolve) => setTimeout(resolve, ms));
    return !received;
  }

  it('hands out ICE servers', async () => {
    const client = await guest();
    expect(await client.emitWithAck('rtc:config')).toEqual({
      ok: true,
      data: { iceServers: [{ urls: ['stun:stun.test:3478'] }], expiresAt: null },
    });
  });

  it('relays ready, offer, answer, candidates and media state between video partners', async () => {
    const { initiator, receiver, matchId } = roles(await pair('video'));

    const ready = nextEvent(initiator, 'rtc:ready');
    receiver.emit('rtc:ready', { matchId });
    expect(await ready).toEqual({ matchId });

    const offer = nextEvent(receiver, 'rtc:offer');
    initiator.emit('rtc:offer', { matchId, sdp: 'v=0 offer' });
    expect(await offer).toEqual({ matchId, sdp: 'v=0 offer' });

    const answer = nextEvent(initiator, 'rtc:answer');
    receiver.emit('rtc:answer', { matchId, sdp: 'v=0 answer' });
    expect(await answer).toEqual({ matchId, sdp: 'v=0 answer' });

    const candidate = nextEvent(receiver, 'rtc:ice-candidate');
    initiator.emit('rtc:ice-candidate', { matchId, candidate: { candidate: 'candidate:1 1 udp 1 1.2.3.4 5 typ host', sdpMid: '0', sdpMLineIndex: 0 } });
    expect((await candidate).candidate.candidate).toContain('typ host');

    const state = nextEvent(initiator, 'rtc:media-state');
    receiver.emit('rtc:media-state', { matchId, audio: false, video: true });
    expect(await state).toEqual({ matchId, audio: false, video: true });
  });

  it('only the initiator may offer and only the receiver may answer', async () => {
    const { initiator, receiver, matchId } = roles(await pair('video'));
    receiver.emit('rtc:offer', { matchId, sdp: 'bad offer' });
    expect(await silent(initiator, 'rtc:offer')).toBe(true);
    initiator.emit('rtc:answer', { matchId, sdp: 'bad answer' });
    expect(await silent(receiver, 'rtc:answer')).toBe(true);
  });

  it('drops signals for text matches, stale matches and outsiders', async () => {
    const text = roles(await pair('text'));
    text.initiator.emit('rtc:offer', { matchId: text.matchId, sdp: 'v=0' });
    expect(await silent(text.receiver, 'rtc:offer')).toBe(true);

    const video = roles(await pair('video'));
    video.initiator.emit('rtc:offer', { matchId: 'some-old-match', sdp: 'v=0' });
    expect(await silent(video.receiver, 'rtc:offer')).toBe(true);

    const outsider = await guest();
    outsider.emit('rtc:ice-candidate', { matchId: video.matchId, candidate: { candidate: 'x' } });
    expect(await silent(video.receiver, 'rtc:ice-candidate')).toBe(true);
  });

  it('rejects oversized SDP', async () => {
    const { initiator, receiver, matchId } = roles(await pair('video'));
    initiator.emit('rtc:offer', { matchId, sdp: 'x'.repeat(30_001) });
    expect(await silent(receiver, 'rtc:offer')).toBe(true);
  });
});

describe('per-IP connection limits', () => {
  it('refuses connections beyond the per-IP cap and admits again after one closes', async () => {
    const server = createServer();
    const limited = createRealtime(server, {
      pairIntervalMs: 60_000,
      connectionLimits: { maxConcurrent: 2, maxPerMinute: 100 },
    });
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const limitedUrl = `http://localhost:${(server.address() as AddressInfo).port}`;
    const open = () =>
      new Promise<Client>((resolve, reject) => {
        const client: Client = createClient(limitedUrl, {
          transports: ['websocket'],
          reconnection: false,
          forceNew: true,
          extraHeaders: { Origin: ORIGIN },
          auth: { guestToken: signGuestToken().token },
        });
        clients.push(client);
        client.once('connect', () => resolve(client));
        client.once('connect_error', reject);
      });

    const first = await open();
    await open();
    await expect(open()).rejects.toThrow('RATE_LIMITED');
    first.disconnect();
    await new Promise((resolve) => setTimeout(resolve, 100));
    await expect(open()).resolves.toBeDefined();
    await limited.close();
  });
});

describe('no state is retained after users leave', () => {
  it('sessions, matches and ended-match memory all return to empty after repeated cycles', async () => {
    const server = createServer();
    const soak = createRealtime(server, {
      pairIntervalMs: 60_000,
      matchmaking: { joinCooldownMs: 0, rematchAvoidMs: 0, reportWindowMs: 0 },
      connectionLimits: { maxConcurrent: 1000, maxPerMinute: 100_000 },
    });
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const soakUrl = `http://localhost:${(server.address() as AddressInfo).port}`;

    for (let round = 0; round < 3; round += 1) {
      const roundClients = await Promise.all(
        Array.from(
          { length: 40 },
          () =>
            new Promise<Client>((resolve, reject) => {
              const client: Client = createClient(soakUrl, {
                transports: ['websocket'],
                reconnection: false,
                forceNew: true,
                extraHeaders: { Origin: ORIGIN },
                auth: { guestToken: signGuestToken().token },
              });
              client.once('connect', () => resolve(client));
              client.once('connect_error', reject);
            }),
        ),
      );
      await Promise.all(roundClients.map((client) => client.emitWithAck('queue:join', { mode: 'text' })));
      await Promise.all(roundClients.map((client) => client.emitWithAck('chat:message', { text: 'hi' })));
      await Promise.all(roundClients.slice(0, 10).map((client) => client.emitWithAck('chat:next')));
      roundClients.forEach((client) => client.disconnect());
      await new Promise((resolve) => setTimeout(resolve, 200));
    }

    expect(soak.matchmaking.sessionsSnapshot()).toHaveLength(0);
    expect(soak.matchmaking.matchesSnapshot()).toHaveLength(0);
    expect(soak.matchmaking.queueSize('text')).toBe(0);
    await new Promise((resolve) => setTimeout(resolve, 5));
    soak.matchmaking.pruneEndedMatches();
    expect(soak.matchmaking.endedMatchCount()).toBe(0);
    expect(soak.io.engine.clientsCount).toBe(0);
    await soak.close();
  });
});
