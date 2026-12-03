import { describe, expect, it } from 'vitest';
import { LiveStatsService } from '../../src/realtime/live/live-stats.service.js';
import { MatchmakingService } from '../../src/realtime/matchmaking/matchmaking.service.js';

const noop = { searching: () => undefined, matched: () => undefined, ended: () => undefined, replaced: () => undefined };

describe('LiveStatsService', () => {
  function setup() {
    let now = 1_000_000;
    const matchmaking = new MatchmakingService(noop, { now: () => now, joinCooldownMs: 0 });
    const live = new LiveStatsService(matchmaking, { now: () => now, disconnectWindowMs: 60_000 });
    const connect = (socketId: string, identityKey: string, country: string | null, identityType: 'guest' | 'user' = 'guest') =>
      matchmaking.connect({ socketId, identityKey, identityType, country });
    return { matchmaking, live, connect, advance: (ms: number) => (now += ms) };
  }

  it('counts unique people, states, chat types and countries', () => {
    const { matchmaking, live, connect } = setup();
    connect('a', 'guest:a', 'IN');
    connect('b', 'guest:b', 'US');
    connect('c', 'user:1', 'IN', 'user');
    connect('c2', 'user:1', 'IN', 'user');
    connect('d', 'guest:d', null);
    connect('e', 'guest:e', 'AU');
    connect('f', 'guest:f', 'AU');
    matchmaking.join('a', { mode: 'text' });
    matchmaking.join('b', { mode: 'text' });
    matchmaking.join('e', { mode: 'video', mediaReady: true });
    matchmaking.join('f', { mode: 'video', mediaReady: true });
    matchmaking.join('d', { mode: 'text' });

    const snapshot = live.snapshot();
    expect(snapshot.totals).toEqual({
      active: 6,
      guests: 5,
      registered: 1,
      searching: 1,
      chatting: 4,
      textChats: 1,
      videoChats: 1,
      relayedVideoChats: 0,
      recentlyDisconnected: 0,
    });
    expect(snapshot.countries).toEqual([
      { code: 'AU', count: 2 },
      { code: 'IN', count: 2 },
      { code: 'US', count: 1 },
      { code: null, count: 1 },
    ]);
    expect(snapshot.connections).toHaveLength(2);
    expect(snapshot.connections[0]).toMatchObject({ mode: 'text', userA: { country: 'IN' }, userB: { country: 'US' } });
  });

  it('counts video calls that report a TURN relay, only from participants of live video matches', () => {
    const { matchmaking, live, connect } = setup();
    connect('v1', 'guest:v1', null);
    connect('v2', 'guest:v2', null);
    connect('t1', 'guest:t1', null);
    connect('t2', 'guest:t2', null);
    matchmaking.join('v1', { mode: 'video', mediaReady: true });
    matchmaking.join('v2', { mode: 'video', mediaReady: true });
    matchmaking.join('t1', { mode: 'text' });
    matchmaking.join('t2', { mode: 'text' });
    const video = matchmaking.matchInfo('v1')?.match.id ?? '';
    const text = matchmaking.matchInfo('t1')?.match.id ?? '';

    expect(matchmaking.setTransport('t1', text, true)).toBe(false);
    expect(matchmaking.setTransport('t1', video, true)).toBe(false);
    expect(matchmaking.setTransport('v1', video, true)).toBe(true);
    expect(live.snapshot().totals.relayedVideoChats).toBe(1);
    expect(live.snapshot().connections.find((c) => c.mode === 'video')?.relayed).toBe(true);
    matchmaking.setTransport('v1', video, false);
    expect(live.snapshot().totals.relayedVideoChats).toBe(0);
  });

  it('contains no identity keys or socket ids', () => {
    const { matchmaking, live, connect } = setup();
    connect('socket-secret-1', 'guest:g_secret', 'IN');
    connect('socket-secret-2', 'user:65aa', 'US', 'user');
    matchmaking.join('socket-secret-1', { mode: 'text' });
    matchmaking.join('socket-secret-2', { mode: 'text' });
    const json = JSON.stringify(live.snapshot());
    expect(json).not.toMatch(/socket-secret|g_secret|65aa|guest:|user:/);
  });

  it('counts disconnects only within the last 60 seconds', () => {
    const { live, advance } = setup();
    live.recordDisconnect();
    live.recordDisconnect();
    advance(30_000);
    live.recordDisconnect();
    expect(live.snapshot().totals.recentlyDisconnected).toBe(3);
    advance(31_000);
    expect(live.snapshot().totals.recentlyDisconnected).toBe(1);
  });
});
