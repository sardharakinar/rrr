import type { ChatServer } from '../types.js';
import type { MatchmakingNotifier } from './matchmaking.service.js';

export function createSocketNotifier(getIo: () => ChatServer): MatchmakingNotifier {
  return {
    searching(socketId, mode) {
      getIo().to(socketId).emit('queue:searching', { mode });
    },
    matched(match, initiator, receiver) {
      getIo().to(initiator.socketId).emit('match:found', {
        matchId: match.id,
        mode: match.mode,
        role: 'initiator',
        partner: { country: receiver.country },
      });
      getIo().to(receiver.socketId).emit('match:found', {
        matchId: match.id,
        mode: match.mode,
        role: 'receiver',
        partner: { country: initiator.country },
      });
    },
    ended(socketId, matchId, reason) {
      getIo().to(socketId).emit('match:ended', { matchId, reason });
    },
    replaced(socketId) {
      getIo().to(socketId).emit('session:replaced');
    },
  };
}
