import { describe, expect, it } from 'vitest';
import type { ChatMode, ServerMatchEndReason } from '../../src/shared/index.js';
import {
  MatchmakingService,
  type MatchmakingNotifier,
  type MatchRecord,
} from '../../src/realtime/matchmaking/matchmaking.service.js';

interface Recorded {
  searching: Array<{ socketId: string; mode: ChatMode }>;
  matched: MatchRecord[];
  ended: Array<{ socketId: string; matchId: string; reason: ServerMatchEndReason }>;
  replaced: string[];
}

function setup(options: { random?: () => number } = {}) {
  let clock = 1_000_000;
  let ids = 0;
  const events: Recorded = { searching: [], matched: [], ended: [], replaced: [] };
  const notifier: MatchmakingNotifier = {
    searching: (socketId, mode) => events.searching.push({ socketId, mode }),
    matched: (match) => events.matched.push({ ...match }),
    ended: (socketId, matchId, reason) => events.ended.push({ socketId, matchId, reason }),
    replaced: (socketId) => events.replaced.push(socketId),
  };
  const service = new MatchmakingService(notifier, {
    now: () => clock,
    random: options.random ?? Math.random,
    createId: () => `m${++ids}`,
    joinCooldownMs: 500,
    reportWindowMs: 60_000,
  });
  const connect = (socketId: string, identityKey = `guest:${socketId}`) =>
    service.connect({ socketId, identityKey, identityType: 'guest', country: null });
  const advance = (ms: number) => {
    clock += ms;
  };
  return { service, events, connect, advance };
}

describe('MatchmakingService', () => {
  it('queues the first user and matches the second', () => {
    const { service, events, connect } = setup();
    connect('a');
    connect('b');

    expect(service.join('a', { mode: 'text' })).toEqual({ ok: true, state: 'searching' });
    expect(events.searching).toEqual([{ socketId: 'a', mode: 'text' }]);

    expect(service.join('b', { mode: 'text' })).toEqual({ ok: true, state: 'matched' });
    expect(events.matched).toHaveLength(1);
    expect(events.matched[0]).toMatchObject({ mode: 'text', initiator: 'a', receiver: 'b' });
    expect(service.queueSize('text')).toBe(0);
    expect(service.partnerOf('a')?.socketId).toBe('b');
  });

  it('never matches a user with themselves or with another tab of the same identity', () => {
    const { service, events, connect, advance } = setup();
    connect('tab1', 'user:1');
    connect('tab2', 'user:1');

    service.join('tab1', { mode: 'text' });
    advance(1000);
    const second = service.join('tab2', { mode: 'text' });

    expect(second).toMatchObject({ ok: false, code: 'SESSION_ACTIVE_ELSEWHERE' });
    expect(events.matched).toHaveLength(0);
    expect(service.queueSize('text')).toBe(1);
  });

  it('keeps text and video queues separate', () => {
    const { service, events, connect } = setup();
    connect('a');
    connect('b');
    service.join('a', { mode: 'text' });
    service.join('b', { mode: 'video', mediaReady: true });

    expect(events.matched).toHaveLength(0);
    expect(service.queueSize('text')).toBe(1);
    expect(service.queueSize('video')).toBe(1);
  });

  it('requires mediaReady for video', () => {
    const { service, connect } = setup();
    connect('a');
    expect(service.join('a', { mode: 'video' })).toMatchObject({ ok: false, code: 'MEDIA_REQUIRED' });
    expect(service.getSession('a')?.state).toBe('idle');
  });

  it('rejects joining twice', () => {
    const { service, connect, advance } = setup();
    connect('a');
    service.join('a', { mode: 'text' });
    advance(1000);
    expect(service.join('a', { mode: 'text' })).toMatchObject({ ok: false, code: 'INVALID_STATE' });
    expect(service.queueSize('text')).toBe(1);
  });

  it('next ends the match, notifies the partner and re-queues the caller', () => {
    const { service, events, connect, advance } = setup();
    connect('a');
    connect('b');
    service.join('a', { mode: 'text' });
    service.join('b', { mode: 'text' });
    advance(1000);

    expect(service.next('b')).toEqual({ ok: true, state: 'searching' });
    expect(events.ended).toEqual([
      { socketId: 'a', matchId: 'm1', reason: 'partner_next' },
      { socketId: 'b', matchId: 'm1', reason: 'self_next' },
    ]);
    expect(service.getSession('a')?.state).toBe('idle');
    expect(service.getSession('b')?.state).toBe('searching');
    expect(service.getMatch('m1')).toBeUndefined();
  });

  it('next is rate limited right after joining', () => {
    const { service, connect } = setup();
    connect('a');
    connect('b');
    service.join('a', { mode: 'text' });
    service.join('b', { mode: 'text' });
    expect(service.next('b')).toMatchObject({ ok: false, code: 'RATE_LIMITED' });
    expect(service.getSession('b')?.state).toBe('matched');
  });

  it('does not instantly re-pair two people who both pressed Next', () => {
    const { service, events, connect, advance } = setup();
    connect('a');
    connect('b');
    service.join('a', { mode: 'text' });
    service.join('b', { mode: 'text' });
    advance(1000);
    service.next('a');
    service.next('b');

    expect(events.matched).toHaveLength(1);
    expect(service.getSession('a')?.state).toBe('searching');
    expect(service.getSession('b')?.state).toBe('searching');

    advance(3000);
    expect(service.pairWaiting()).toBe(0);

    advance(10_000);
    expect(service.pairWaiting()).toBe(1);
    expect(service.partnerOf('a')?.socketId).toBe('b');
  });

  it('a newcomer is matched randomly among everyone waiting', () => {
    const counts = new Map<string, number>();
    for (let trial = 0; trial < 200; trial += 1) {
      const { service, events, connect, advance } = setup();
      connect('a');
      connect('b');
      service.join('a', { mode: 'text' });
      service.join('b', { mode: 'text' });
      advance(1000);
      service.next('a');
      service.next('b');
      connect('c');
      service.join('c', { mode: 'text' });
      const partner = events.matched.at(-1)?.initiator ?? 'none';
      counts.set(partner, (counts.get(partner) ?? 0) + 1);
    }
    expect([...counts.keys()].sort()).toEqual(['a', 'b']);
    expect(counts.get('a')).toBeGreaterThan(60);
    expect(counts.get('b')).toBeGreaterThan(60);
  });

  it('when two pairs all press Next, everyone is cross-matched and nobody gets their previous partner', () => {
    for (let trial = 0; trial < 50; trial += 1) {
      const { service, connect, advance } = setup();
      for (const id of ['a', 'b', 'c', 'd']) {
        connect(id);
      }
      for (const id of ['a', 'b', 'c', 'd']) {
        service.join(id, { mode: 'text' });
      }
      expect(service.partnerOf('a')?.socketId).toBe('b');
      expect(service.partnerOf('c')?.socketId).toBe('d');
      advance(1000);
      for (const id of ['a', 'b', 'c', 'd']) {
        service.next(id);
      }
      service.pairWaiting();

      const pairs = service.matchesSnapshot().map((match) => [match.initiator, match.receiver].sort().join('-'));
      expect(pairs).toHaveLength(2);
      expect(pairs).not.toContain('a-b');
      expect(pairs).not.toContain('c-d');
    }
  });

  it('stop ends the match for both and leaves both idle', () => {
    const { service, events, connect } = setup();
    connect('a');
    connect('b');
    service.join('a', { mode: 'text' });
    service.join('b', { mode: 'text' });

    expect(service.stop('a')).toEqual({ ok: true, state: 'idle' });
    expect(events.ended).toEqual([
      { socketId: 'b', matchId: 'm1', reason: 'partner_stop' },
      { socketId: 'a', matchId: 'm1', reason: 'self_stop' },
    ]);
    expect(service.getSession('b')?.state).toBe('idle');
  });

  it('stop while searching just leaves the queue', () => {
    const { service, events, connect } = setup();
    connect('a');
    service.join('a', { mode: 'text' });
    service.stop('a');
    expect(service.queueSize('text')).toBe(0);
    expect(events.ended).toHaveLength(0);
  });

  it('disconnect notifies the partner and removes the session', () => {
    const { service, events, connect } = setup();
    connect('a');
    connect('b');
    service.join('a', { mode: 'text' });
    service.join('b', { mode: 'text' });

    service.disconnect('a');
    expect(events.ended).toEqual([{ socketId: 'b', matchId: 'm1', reason: 'partner_disconnected' }]);
    expect(service.getSession('a')).toBeUndefined();
    expect(service.getSession('b')?.state).toBe('idle');
  });

  it('disconnect while searching removes the user from the queue', () => {
    const { service, connect } = setup();
    connect('a');
    service.join('a', { mode: 'text' });
    service.disconnect('a');
    expect(service.queueSize('text')).toBe(0);
  });

  it('takeover moves the active session to the new tab and frees the partner', () => {
    const { service, events, connect, advance } = setup();
    connect('tab1', 'user:1');
    connect('tab2', 'user:1');
    connect('x');
    service.join('tab1', { mode: 'text' });
    service.join('x', { mode: 'text' });
    advance(1000);

    expect(service.join('tab2', { mode: 'text', takeover: true })).toEqual({ ok: true, state: 'searching' });
    expect(events.replaced).toEqual(['tab1']);
    expect(events.ended).toEqual([
      { socketId: 'x', matchId: 'm1', reason: 'partner_disconnected' },
      { socketId: 'tab1', matchId: 'm1', reason: 'replaced' },
    ]);
    expect(service.getSession('tab1')?.state).toBe('idle');
  });

  it('reportContext works during a match and for 60 s after it ends, only for participants', () => {
    const { service, connect, advance } = setup();
    connect('a');
    connect('b');
    connect('x');
    service.join('a', { mode: 'text' });
    service.join('b', { mode: 'text' });

    const during = service.reportContext('a', 'm1');
    expect(during?.reported.socketId).toBe('b');
    expect(during?.reported.sessionRef).toMatch(/^s-/);
    expect(service.reportContext('x', 'm1')).toBeNull();

    service.disconnect('b');
    advance(59_000);
    expect(service.reportContext('a', 'm1')?.reported.identityKey).toBe('guest:b');
    advance(2_000);
    expect(service.reportContext('a', 'm1')).toBeNull();
  });

  it('sweep removes sessions whose sockets are gone', () => {
    const { service, connect } = setup();
    connect('alive');
    connect('ghost');
    service.join('ghost', { mode: 'text' });
    expect(service.sweep((id) => id === 'alive')).toBe(1);
    expect(service.queueSize('text')).toBe(0);
  });

  it('pairs 100 simultaneous joiners into exactly 50 unique matches', () => {
    const { service, events, connect } = setup();
    for (let i = 0; i < 100; i += 1) {
      connect(`s${i}`);
    }
    for (let i = 0; i < 100; i += 1) {
      service.join(`s${i}`, { mode: 'text' });
    }
    expect(events.matched).toHaveLength(50);
    const members = events.matched.flatMap((match) => [match.initiator, match.receiver]);
    expect(new Set(members).size).toBe(100);
    expect(service.queueSize('text')).toBe(0);
  });

  it('keeps every invariant under thousands of random operations', () => {
    let seed = 42;
    const random = () => {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
      return seed / 2_147_483_648;
    };
    const { service, connect, advance } = setup({ random });
    const live = new Set<string>();
    let nextId = 0;

    for (let step = 0; step < 5000; step += 1) {
      advance(Math.floor(random() * 400));
      const roll = random();
      const ids = [...live];
      const pick = ids[Math.floor(random() * ids.length)];
      if (roll < 0.15 || ids.length < 2) {
        const id = `c${nextId++}`;
        const identity = random() < 0.1 && ids.length > 0 ? service.getSession(ids[0]!)?.identityKey : undefined;
        connect(id, identity ?? `guest:${id}`);
        live.add(id);
      } else if (pick && roll < 0.45) {
        service.join(pick, { mode: random() < 0.5 ? 'text' : 'video', mediaReady: true, takeover: random() < 0.3 });
      } else if (pick && roll < 0.65) {
        service.next(pick);
      } else if (pick && roll < 0.8) {
        service.stop(pick);
      } else if (pick && roll < 0.9) {
        service.leave(pick);
      } else if (pick) {
        service.disconnect(pick);
        live.delete(pick);
      }

      if (step % 7 === 0) {
        service.pairWaiting();
      }

      const sessions = service.sessionsSnapshot();
      const matches = service.matchesSnapshot();
      const inMatch = new Map<string, number>();
      for (const match of matches) {
        expect(match.initiator).not.toBe(match.receiver);
        const a = service.getSession(match.initiator);
        const b = service.getSession(match.receiver);
        expect(a?.matchId).toBe(match.id);
        expect(b?.matchId).toBe(match.id);
        expect(a?.identityKey).not.toBe(b?.identityKey);
        for (const id of [match.initiator, match.receiver]) {
          inMatch.set(id, (inMatch.get(id) ?? 0) + 1);
        }
      }
      for (const count of inMatch.values()) {
        expect(count).toBe(1);
      }
      const activeIdentities = new Map<string, number>();
      for (const session of sessions) {
        expect(live.has(session.socketId)).toBe(true);
        if (session.state === 'matched') {
          expect(inMatch.get(session.socketId)).toBe(1);
        } else {
          expect(inMatch.has(session.socketId)).toBe(false);
        }
        if (session.state !== 'idle') {
          activeIdentities.set(session.identityKey, (activeIdentities.get(session.identityKey) ?? 0) + 1);
        }
      }
      for (const count of activeIdentities.values()) {
        expect(count).toBe(1);
      }
      const searching = sessions.filter((session) => session.state === 'searching');
      expect(service.queueSize('text') + service.queueSize('video')).toBe(searching.length);
    }
  });
});
