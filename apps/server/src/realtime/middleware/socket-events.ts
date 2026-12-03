import type { z } from 'zod';
import { ERROR_CODES, type ApiResponse, type ErrorCode } from '../../shared/index.js';
import { logger } from '../../utils/logger.js';
import type { ChatSocket } from '../types.js';
import { TokenBucket } from './token-bucket.js';

type Ack = (response: ApiResponse<unknown>) => void;

interface RawEventSocket {
  on(event: string, listener: (...args: unknown[]) => void): unknown;
}

export interface EventRateLimit {
  capacity: number;
  refillPerSecond: number;
}

export type EventResult<T> = { ok: true; data: T } | { ok: false; code: ErrorCode; message: string };

const MAX_VIOLATIONS = 20;

export function createEventRegistrar(socket: ChatSocket) {
  let violations = 0;
  const raw = socket as unknown as RawEventSocket;

  const penalize = () => {
    violations += 1;
    if (violations >= MAX_VIOLATIONS) {
      logger.warn({ socketId: socket.id }, 'Disconnecting socket after repeated invalid or excessive events');
      socket.disconnect(true);
    }
  };

  function register<Payload, Result>(
    event: string,
    options: { schema: z.ZodType<Payload> | null; rateLimit: EventRateLimit; ack?: 'required' | 'none' },
    handler: (payload: Payload) => EventResult<Result>,
  ): void {
    const ackMode = options.ack ?? 'required';
    const bucket = new TokenBucket(options.rateLimit.capacity, options.rateLimit.refillPerSecond);

    raw.on(event, (...args: unknown[]) => {
      const last = args[args.length - 1];
      const ack: Ack | null = typeof last === 'function' ? (last as Ack) : null;
      const reply = (response: ApiResponse<unknown>) => {
        if (ack) {
          ack(response);
        }
      };

      if (!ack && ackMode === 'required') {
        penalize();
        return;
      }
      if (!bucket.take()) {
        penalize();
        reply({ ok: false, error: { code: ERROR_CODES.RATE_LIMITED, message: 'Too many requests. Slow down.' } });
        return;
      }

      let payload: Payload;
      if (options.schema) {
        const parsed = options.schema.safeParse(ack ? (args.length > 1 ? args[0] : undefined) : args[0]);
        if (!parsed.success) {
          penalize();
          reply({ ok: false, error: { code: ERROR_CODES.VALIDATION_ERROR, message: 'Invalid request.' } });
          return;
        }
        payload = parsed.data;
      } else {
        payload = undefined as Payload;
      }

      try {
        const result = handler(payload);
        reply(result.ok ? { ok: true, data: result.data } : { ok: false, error: { code: result.code, message: result.message } });
      } catch (error) {
        logger.error({ err: error, event, socketId: socket.id }, 'Socket event handler failed');
        reply({ ok: false, error: { code: ERROR_CODES.INTERNAL_ERROR, message: 'Something went wrong.' } });
      }
    });
  }

  return { register };
}
