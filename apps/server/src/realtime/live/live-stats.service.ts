import type { CountryCount, LiveConnection, LiveSnapshot } from '../../shared/index.js';
import type { MatchmakingService } from '../matchmaking/matchmaking.service.js';

export interface LiveStatsOptions {
  now?: () => number;
  disconnectWindowMs?: number;
  maxConnections?: number;
}

export class LiveStatsService {
  private disconnects: number[] = [];
  private readonly now: () => number;
  private readonly disconnectWindowMs: number;
  private readonly maxConnections: number;

  constructor(
    private readonly matchmaking: MatchmakingService,
    options: LiveStatsOptions = {},
  ) {
    this.now = options.now ?? Date.now;
    this.disconnectWindowMs = options.disconnectWindowMs ?? 60_000;
    this.maxConnections = options.maxConnections ?? 200;
  }

  recordDisconnect(): void {
    this.disconnects.push(this.now());
    this.pruneDisconnects();
  }

  snapshot(): LiveSnapshot {
    this.pruneDisconnects();
    const sessions = this.matchmaking.sessionsSnapshot();
    const matches = this.matchmaking.matchesSnapshot();

    const identities = new Map<string, { type: 'guest' | 'user'; country: string | null }>();
    for (const session of sessions) {
      if (!identities.has(session.identityKey)) {
        identities.set(session.identityKey, { type: session.identityType, country: session.country });
      }
    }

    let guests = 0;
    const byCountry = new Map<string | null, number>();
    for (const identity of identities.values()) {
      if (identity.type === 'guest') {
        guests += 1;
      }
      byCountry.set(identity.country, (byCountry.get(identity.country) ?? 0) + 1);
    }

    const countries: CountryCount[] = [...byCountry.entries()]
      .map(([code, count]) => ({ code, count }))
      .sort((a, b) => {
        if (a.code === null) return 1;
        if (b.code === null) return -1;
        return b.count - a.count || a.code.localeCompare(b.code);
      });

    const connections: LiveConnection[] = [...matches]
      .sort((a, b) => a.startedAt - b.startedAt)
      .slice(0, this.maxConnections)
      .map((match) => ({
        matchId: match.id,
        mode: match.mode,
        userA: { country: match.participants[0].country },
        userB: { country: match.participants[1].country },
        relayed: match.relayedBy.length > 0,
        startedAt: new Date(match.startedAt).toISOString(),
      }));

    const textChats = matches.filter((match) => match.mode === 'text').length;

    return {
      totals: {
        active: identities.size,
        guests,
        registered: identities.size - guests,
        searching: sessions.filter((session) => session.state === 'searching').length,
        chatting: sessions.filter((session) => session.state === 'matched').length,
        textChats,
        videoChats: matches.length - textChats,
        relayedVideoChats: matches.filter((match) => match.relayedBy.length > 0).length,
        recentlyDisconnected: this.disconnects.length,
      },
      countries,
      connections,
      generatedAt: new Date(this.now()).toISOString(),
    };
  }

  private pruneDisconnects(): void {
    const cutoff = this.now() - this.disconnectWindowMs;
    while (this.disconnects.length > 0 && (this.disconnects[0] ?? 0) < cutoff) {
      this.disconnects.shift();
    }
  }
}
