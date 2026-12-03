import { randomUUID } from 'node:crypto';
import type { ChatMode, ErrorCode, IdentityType, MatchRole, ServerMatchEndReason } from '../../shared/index.js';
import { ERROR_CODES } from '../../shared/index.js';

export type SessionState = 'idle' | 'searching' | 'matched';

export interface SessionIdentity {
  socketId: string;
  identityKey: string;
  identityType: IdentityType;
  country: string | null;
}

export interface ParticipantSnapshot {
  socketId: string;
  identityKey: string;
  identityType: IdentityType;
  country: string | null;
  sessionRef: string;
}

export interface EndedMatchRecord {
  id: string;
  mode: ChatMode;
  participants: [ParticipantSnapshot, ParticipantSnapshot];
  startedAt: number;
  endedAt: number;
}

export interface ReportContext {
  matchId: string;
  mode: ChatMode;
  reporter: ParticipantSnapshot;
  reported: ParticipantSnapshot;
}

export interface ChatSessionRecord extends SessionIdentity {
  sessionRef: string;
  state: SessionState;
  mode: ChatMode | null;
  mediaReady: boolean;
  matchId: string | null;
  lastPartnerKey: string | null;
  lastPartnerEndedAt: number;
  lastJoinAt: number;
  connectedAt: number;
}

export interface MatchRecord {
  id: string;
  mode: ChatMode;
  initiator: string;
  receiver: string;
  participants: [ParticipantSnapshot, ParticipantSnapshot];
  relayedBy: string[];
  startedAt: number;
}

export interface MatchmakingNotifier {
  searching(socketId: string, mode: ChatMode): void;
  matched(match: MatchRecord, initiator: ChatSessionRecord, receiver: ChatSessionRecord): void;
  ended(socketId: string, matchId: string, reason: ServerMatchEndReason): void;
  replaced(socketId: string): void;
}

export type MatchmakingResult =
  | { ok: true; state: SessionState }
  | { ok: false; code: ErrorCode; message: string };

export interface JoinOptions {
  mode: ChatMode;
  mediaReady?: boolean | undefined;
  takeover?: boolean | undefined;
}

export interface MatchmakingOptions {
  now?: () => number;
  random?: () => number;
  createId?: () => string;
  joinCooldownMs?: number;
  rematchAvoidMs?: number;
  reportWindowMs?: number;
}

class WaitingQueue {
  private readonly order: string[] = [];
  private readonly positions = new Map<string, number>();

  get size(): number {
    return this.order.length;
  }

  has(socketId: string): boolean {
    return this.positions.has(socketId);
  }

  add(socketId: string): void {
    if (this.positions.has(socketId)) {
      return;
    }
    this.positions.set(socketId, this.order.length);
    this.order.push(socketId);
  }

  remove(socketId: string): void {
    const index = this.positions.get(socketId);
    if (index === undefined) {
      return;
    }
    const last = this.order.pop();
    if (last !== undefined && last !== socketId) {
      this.order[index] = last;
      this.positions.set(last, index);
    }
    this.positions.delete(socketId);
  }

  values(): readonly string[] {
    return this.order;
  }
}

function snapshot(session: ChatSessionRecord): ParticipantSnapshot {
  return {
    socketId: session.socketId,
    identityKey: session.identityKey,
    identityType: session.identityType,
    country: session.country,
    sessionRef: session.sessionRef,
  };
}

function failure(code: ErrorCode, message: string): MatchmakingResult {
  return { ok: false, code, message };
}

export class MatchmakingService {
  private readonly sessions = new Map<string, ChatSessionRecord>();
  private readonly matches = new Map<string, MatchRecord>();
  private readonly endedMatches = new Map<string, EndedMatchRecord>();
  private readonly activeByIdentity = new Map<string, string>();
  private readonly queues: Record<ChatMode, WaitingQueue> = { text: new WaitingQueue(), video: new WaitingQueue() };
  private readonly now: () => number;
  private readonly random: () => number;
  private readonly createId: () => string;
  private readonly joinCooldownMs: number;
  private readonly rematchAvoidMs: number;
  private readonly reportWindowMs: number;

  constructor(
    private readonly notifier: MatchmakingNotifier,
    options: MatchmakingOptions = {},
  ) {
    this.now = options.now ?? Date.now;
    this.random = options.random ?? Math.random;
    this.createId = options.createId ?? randomUUID;
    this.joinCooldownMs = options.joinCooldownMs ?? 500;
    this.rematchAvoidMs = options.rematchAvoidMs ?? 10_000;
    this.reportWindowMs = options.reportWindowMs ?? 60_000;
  }

  connect(identity: SessionIdentity): void {
    this.sessions.set(identity.socketId, {
      ...identity,
      sessionRef: `s-${randomUUID().replace(/-/g, '').slice(0, 10)}`,
      state: 'idle',
      mode: null,
      mediaReady: false,
      matchId: null,
      lastPartnerKey: null,
      lastPartnerEndedAt: Number.NEGATIVE_INFINITY,
      lastJoinAt: Number.NEGATIVE_INFINITY,
      connectedAt: this.now(),
    });
  }

  disconnect(socketId: string): void {
    const session = this.sessions.get(socketId);
    if (!session) {
      return;
    }
    this.deactivate(session, { self: null, partner: 'partner_disconnected' });
    this.sessions.delete(socketId);
  }

  join(socketId: string, options: JoinOptions): MatchmakingResult {
    const session = this.sessions.get(socketId);
    if (!session) {
      return failure(ERROR_CODES.UNAUTHORIZED, 'Session not found. Please reconnect.');
    }
    if (session.state !== 'idle') {
      return failure(ERROR_CODES.INVALID_STATE, 'You are already searching or chatting.');
    }
    if (options.mode === 'video' && options.mediaReady !== true) {
      return failure(ERROR_CODES.MEDIA_REQUIRED, 'Camera and microphone are required for video chat.');
    }
    const cooldown = this.checkCooldown(session);
    if (cooldown) {
      return cooldown;
    }

    const activeSocketId = this.activeByIdentity.get(session.identityKey);
    if (activeSocketId !== undefined && activeSocketId !== socketId) {
      const active = this.sessions.get(activeSocketId);
      if (active && active.state !== 'idle') {
        if (!options.takeover) {
          return failure(ERROR_CODES.SESSION_ACTIVE_ELSEWHERE, 'You are already chatting in another tab.');
        }
        this.deactivate(active, { self: 'replaced', partner: 'partner_disconnected' });
        this.notifier.replaced(active.socketId);
      }
    }

    session.mode = options.mode;
    session.mediaReady = options.mediaReady === true;
    session.lastJoinAt = this.now();
    this.enqueue(session);
    return { ok: true, state: session.state };
  }

  leave(socketId: string): MatchmakingResult {
    const session = this.sessions.get(socketId);
    if (!session) {
      return failure(ERROR_CODES.UNAUTHORIZED, 'Session not found. Please reconnect.');
    }
    if (session.state === 'searching') {
      this.deactivate(session, { self: null, partner: 'partner_stop' });
    }
    return { ok: true, state: session.state };
  }

  stop(socketId: string): MatchmakingResult {
    const session = this.sessions.get(socketId);
    if (!session) {
      return failure(ERROR_CODES.UNAUTHORIZED, 'Session not found. Please reconnect.');
    }
    this.deactivate(session, { self: 'self_stop', partner: 'partner_stop' });
    return { ok: true, state: session.state };
  }

  next(socketId: string): MatchmakingResult {
    const session = this.sessions.get(socketId);
    if (!session) {
      return failure(ERROR_CODES.UNAUTHORIZED, 'Session not found. Please reconnect.');
    }
    if (session.state === 'searching') {
      return { ok: true, state: session.state };
    }
    if (session.mode === null) {
      return failure(ERROR_CODES.INVALID_STATE, 'Start a chat first.');
    }
    const cooldown = this.checkCooldown(session);
    if (cooldown) {
      return cooldown;
    }
    if (session.state === 'idle') {
      const activeSocketId = this.activeByIdentity.get(session.identityKey);
      if (activeSocketId !== undefined && activeSocketId !== socketId) {
        return failure(ERROR_CODES.SESSION_ACTIVE_ELSEWHERE, 'You are already chatting in another tab.');
      }
    }
    this.deactivate(session, { self: 'self_next', partner: 'partner_next' });
    session.lastJoinAt = this.now();
    this.enqueue(session);
    return { ok: true, state: session.state };
  }

  pairWaiting(): number {
    let created = 0;
    for (const mode of ['text', 'video'] as const) {
      for (const socketId of [...this.queues[mode].values()]) {
        const session = this.sessions.get(socketId);
        if (!session || session.state !== 'searching') {
          continue;
        }
        const partner = this.pickPartner(session, mode);
        if (partner) {
          this.queues[mode].remove(session.socketId);
          this.queues[mode].remove(partner.socketId);
          this.createMatch(mode, partner, session);
          created += 1;
        }
      }
    }
    return created;
  }

  reportContext(socketId: string, matchId: string): ReportContext | null {
    const live = this.matches.get(matchId);
    const record = live
      ? { id: live.id, mode: live.mode, participants: live.participants }
      : this.recentlyEnded(matchId);
    if (!record) {
      return null;
    }
    const [first, second] = record.participants;
    if (first.socketId === socketId) {
      return { matchId: record.id, mode: record.mode, reporter: first, reported: second };
    }
    if (second.socketId === socketId) {
      return { matchId: record.id, mode: record.mode, reporter: second, reported: first };
    }
    return null;
  }

  private recentlyEnded(matchId: string): EndedMatchRecord | undefined {
    const ended = this.endedMatches.get(matchId);
    if (!ended) {
      return undefined;
    }
    if (this.now() - ended.endedAt > this.reportWindowMs) {
      this.endedMatches.delete(matchId);
      return undefined;
    }
    return ended;
  }

  pruneEndedMatches(): void {
    const cutoff = this.now() - this.reportWindowMs;
    for (const [id, ended] of this.endedMatches) {
      if (ended.endedAt < cutoff) {
        this.endedMatches.delete(id);
      }
    }
  }

  sweep(isConnected: (socketId: string) => boolean): number {
    this.pruneEndedMatches();
    let removed = 0;
    for (const socketId of [...this.sessions.keys()]) {
      if (!isConnected(socketId)) {
        this.disconnect(socketId);
        removed += 1;
      }
    }
    return removed;
  }

  getSession(socketId: string): Readonly<ChatSessionRecord> | undefined {
    return this.sessions.get(socketId);
  }

  getMatch(matchId: string): Readonly<MatchRecord> | undefined {
    return this.matches.get(matchId);
  }

  matchInfo(socketId: string): { match: Readonly<MatchRecord>; role: MatchRole; partnerSocketId: string } | undefined {
    const session = this.sessions.get(socketId);
    if (!session || session.matchId === null) {
      return undefined;
    }
    const match = this.matches.get(session.matchId);
    if (!match) {
      return undefined;
    }
    const role: MatchRole = match.initiator === socketId ? 'initiator' : 'receiver';
    return { match, role, partnerSocketId: role === 'initiator' ? match.receiver : match.initiator };
  }

  partnerOf(socketId: string): Readonly<ChatSessionRecord> | undefined {
    const session = this.sessions.get(socketId);
    if (!session || session.matchId === null) {
      return undefined;
    }
    const match = this.matches.get(session.matchId);
    if (!match) {
      return undefined;
    }
    return this.sessions.get(match.initiator === socketId ? match.receiver : match.initiator);
  }

  sessionsSnapshot(): ReadonlyArray<Readonly<ChatSessionRecord>> {
    return [...this.sessions.values()];
  }

  matchesSnapshot(): ReadonlyArray<Readonly<MatchRecord>> {
    return [...this.matches.values()];
  }

  setTransport(socketId: string, matchId: string, relayed: boolean): boolean {
    const session = this.sessions.get(socketId);
    const match = session?.matchId === matchId ? this.matches.get(matchId) : undefined;
    if (!match || match.mode !== 'video') {
      return false;
    }
    const others = match.relayedBy.filter((id) => id !== socketId);
    match.relayedBy = relayed ? [...others, socketId] : others;
    return true;
  }

  endedMatchCount(): number {
    return this.endedMatches.size;
  }

  queueSize(mode: ChatMode): number {
    return this.queues[mode].size;
  }

  private checkCooldown(session: ChatSessionRecord): MatchmakingResult | null {
    if (this.now() - session.lastJoinAt < this.joinCooldownMs) {
      return failure(ERROR_CODES.RATE_LIMITED, 'You are going too fast. Please wait a moment.');
    }
    return null;
  }

  private enqueue(session: ChatSessionRecord): void {
    const mode = session.mode;
    if (mode === null) {
      return;
    }
    this.activeByIdentity.set(session.identityKey, session.socketId);
    const partner = this.pickPartner(session, mode);
    if (!partner) {
      session.state = 'searching';
      this.queues[mode].add(session.socketId);
      this.notifier.searching(session.socketId, mode);
      return;
    }
    this.queues[mode].remove(partner.socketId);
    this.createMatch(mode, partner, session);
  }

  private createMatch(mode: ChatMode, initiator: ChatSessionRecord, receiver: ChatSessionRecord): void {
    const match: MatchRecord = {
      id: this.createId(),
      mode,
      initiator: initiator.socketId,
      receiver: receiver.socketId,
      participants: [snapshot(initiator), snapshot(receiver)],
      relayedBy: [],
      startedAt: this.now(),
    };
    this.matches.set(match.id, match);
    for (const member of [initiator, receiver]) {
      member.state = 'matched';
      member.matchId = match.id;
    }
    initiator.lastPartnerKey = receiver.identityKey;
    receiver.lastPartnerKey = initiator.identityKey;
    this.notifier.matched(match, initiator, receiver);
  }

  private recentlyPaired(a: ChatSessionRecord, b: ChatSessionRecord): boolean {
    const now = this.now();
    return (
      (a.lastPartnerKey === b.identityKey && now - a.lastPartnerEndedAt < this.rematchAvoidMs) ||
      (b.lastPartnerKey === a.identityKey && now - b.lastPartnerEndedAt < this.rematchAvoidMs)
    );
  }

  private pickPartner(session: ChatSessionRecord, mode: ChatMode): ChatSessionRecord | undefined {
    const pool: ChatSessionRecord[] = [];
    for (const candidateId of this.queues[mode].values()) {
      const candidate = this.sessions.get(candidateId);
      if (
        !candidate ||
        candidate.socketId === session.socketId ||
        candidate.identityKey === session.identityKey ||
        candidate.state !== 'searching' ||
        this.recentlyPaired(session, candidate)
      ) {
        continue;
      }
      pool.push(candidate);
    }
    if (pool.length === 0) {
      return undefined;
    }
    return pool[Math.floor(this.random() * pool.length)];
  }

  private deactivate(
    session: ChatSessionRecord,
    reasons: { self: ServerMatchEndReason | null; partner: ServerMatchEndReason },
  ): void {
    if (session.state === 'searching' && session.mode !== null) {
      this.queues[session.mode].remove(session.socketId);
    }

    if (session.state === 'matched' && session.matchId !== null) {
      const match = this.matches.get(session.matchId);
      this.matches.delete(session.matchId);
      if (match) {
        this.endedMatches.set(match.id, {
          id: match.id,
          mode: match.mode,
          participants: match.participants,
          startedAt: match.startedAt,
          endedAt: this.now(),
        });
        const partnerId = match.initiator === session.socketId ? match.receiver : match.initiator;
        const partner = this.sessions.get(partnerId);
        const endedAt = this.now();
        session.lastPartnerEndedAt = endedAt;
        if (partner) {
          partner.lastPartnerEndedAt = endedAt;
          this.resetToIdle(partner);
          this.notifier.ended(partner.socketId, match.id, reasons.partner);
        }
        if (reasons.self) {
          this.notifier.ended(session.socketId, match.id, reasons.self);
        }
      }
    }

    this.resetToIdle(session);
  }

  private resetToIdle(session: ChatSessionRecord): void {
    session.state = 'idle';
    session.matchId = null;
    if (this.activeByIdentity.get(session.identityKey) === session.socketId) {
      this.activeByIdentity.delete(session.identityKey);
    }
  }
}
