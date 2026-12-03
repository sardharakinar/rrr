import { MatchmakingService, type MatchmakingOptions } from './matchmaking/matchmaking.service.js';
import { createSocketNotifier } from './matchmaking/socket-notifier.js';
import { LiveStatsService, type LiveStatsOptions } from './live/live-stats.service.js';
import { ReportStore, type ReportStoreOptions } from './reports/report.store.js';
import type { ChatServer } from './types.js';

export interface RealtimeStateOptions {
  matchmaking?: MatchmakingOptions;
  reports?: ReportStoreOptions;
  live?: LiveStatsOptions;
}

export interface RealtimeState {
  matchmaking: MatchmakingService;
  reports: ReportStore;
  live: LiveStatsService;
  attachIo: (io: ChatServer) => void;
}

export function createRealtimeState(options: RealtimeStateOptions = {}): RealtimeState {
  let io: ChatServer | undefined;
  const matchmaking = new MatchmakingService(
    createSocketNotifier(() => {
      if (!io) {
        throw new Error('Socket.IO server not attached');
      }
      return io;
    }),
    options.matchmaking,
  );
  const reports = new ReportStore(options.reports);
  const live = new LiveStatsService(matchmaking, options.live);
  return {
    matchmaking,
    reports,
    live,
    attachIo: (server) => {
      io = server;
    },
  };
}
