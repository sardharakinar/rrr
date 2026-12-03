import { queueJoinSchema, type QueueJoinPayload, type QueueStateResult } from '../../shared/index.js';
import type { MatchmakingResult, MatchmakingService } from '../matchmaking/matchmaking.service.js';
import { createEventRegistrar, type EventResult } from '../middleware/socket-events.js';
import type { ChatSocket } from '../types.js';

const QUEUE_ACTION_LIMIT = { capacity: 4, refillPerSecond: 2 };

function toEventResult(result: MatchmakingResult): EventResult<QueueStateResult> {
  return result.ok ? { ok: true, data: { state: result.state } } : result;
}

export function registerMatchmakingHandlers(socket: ChatSocket, matchmaking: MatchmakingService): void {
  const { register } = createEventRegistrar(socket);

  register<QueueJoinPayload, QueueStateResult>('queue:join', { schema: queueJoinSchema, rateLimit: QUEUE_ACTION_LIMIT }, (payload) =>
    toEventResult(matchmaking.join(socket.id, payload)),
  );
  register<undefined, QueueStateResult>('queue:leave', { schema: null, rateLimit: QUEUE_ACTION_LIMIT }, () =>
    toEventResult(matchmaking.leave(socket.id)),
  );
  register<undefined, QueueStateResult>('chat:next', { schema: null, rateLimit: QUEUE_ACTION_LIMIT }, () =>
    toEventResult(matchmaking.next(socket.id)),
  );
  register<undefined, QueueStateResult>('chat:stop', { schema: null, rateLimit: QUEUE_ACTION_LIMIT }, () =>
    toEventResult(matchmaking.stop(socket.id)),
  );
}
