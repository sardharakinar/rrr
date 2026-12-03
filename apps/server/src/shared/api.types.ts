import type { ErrorCode } from './error-codes.js';

export interface ApiErrorBody {
  code: ErrorCode;
  message: string;
  fields?: Record<string, string>;
}

export interface ApiSuccess<T> {
  ok: true;
  data: T;
}

export interface ApiFailure {
  ok: false;
  error: ApiErrorBody;
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

export type DatabaseStatus = 'connected' | 'connecting' | 'disconnected';

export interface HealthResponse {
  status: 'ok';
  uptimeSeconds: number;
  database: DatabaseStatus;
  serverTime: string;
}
