import { mkdirSync } from 'node:fs';
import path from 'node:path';
import mongoose from 'mongoose';
import { appConfig } from '../config/app.config.js';
import { env, MEMORY_MONGODB_URI } from '../config/env.js';
import type { DatabaseStatus } from '../shared/index.js';
import { logger } from '../utils/logger.js';

mongoose.set('strictQuery', true);
mongoose.set('bufferCommands', false);

interface MemoryServerHandle {
  getUri: () => string;
  stop: (options?: { doCleanup?: boolean; force?: boolean }) => Promise<boolean>;
}

let retryTimer: NodeJS.Timeout | undefined;
let stopped = false;
let memoryServer: MemoryServerHandle | undefined;
const readyListeners: Array<() => Promise<void> | void> = [];

export function getDatabaseStatus(): DatabaseStatus {
  switch (mongoose.connection.readyState) {
    case mongoose.ConnectionStates.connected:
      return 'connected';
    case mongoose.ConnectionStates.connecting:
      return 'connecting';
    default:
      return 'disconnected';
  }
}

export function isDatabaseReady(): boolean {
  return getDatabaseStatus() === 'connected';
}

export function onDatabaseReady(listener: () => Promise<void> | void): void {
  readyListeners.push(listener);
}

export async function ensureIndexes(): Promise<void> {
  await Promise.all(mongoose.modelNames().map((name) => mongoose.model(name).createIndexes()));
}

async function resolveMongoUri(): Promise<string> {
  if (env.MONGODB_URI !== MEMORY_MONGODB_URI) {
    return env.MONGODB_URI;
  }
  if (!memoryServer) {
    const dbPath = path.resolve(env.MONGODB_MEMORY_DB_PATH);
    mkdirSync(dbPath, { recursive: true });
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create({
      instance: { dbPath, storageEngine: 'wiredTiger' },
    });
    logger.warn(`Using development in-memory MongoDB (data kept in ${dbPath}). Never use this in production.`);
  }
  return memoryServer.getUri();
}

async function attemptConnection(): Promise<void> {
  if (stopped) {
    return;
  }
  try {
    const uri = await resolveMongoUri();
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: appConfig.database.serverSelectionTimeoutMs,
    });
    await ensureIndexes();
    logger.info('MongoDB connected');
    for (const listener of readyListeners) {
      await listener();
    }
  } catch (error) {
    if (stopped) {
      return;
    }
    logger.warn(
      { reason: error instanceof Error ? error.message : String(error) },
      `MongoDB unavailable, retrying in ${appConfig.database.retryDelayMs / 1000}s`,
    );
    retryTimer = setTimeout(() => {
      void attemptConnection();
    }, appConfig.database.retryDelayMs);
  }
}

export function connectDatabase(): void {
  stopped = false;
  void attemptConnection();
}

export async function disconnectDatabase(): Promise<void> {
  stopped = true;
  if (retryTimer) {
    clearTimeout(retryTimer);
  }
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop({ doCleanup: false });
    memoryServer = undefined;
  }
}
