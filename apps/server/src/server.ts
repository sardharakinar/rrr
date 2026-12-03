import { createServer } from 'node:http';
import { createApp } from './app.js';
import { appConfig } from './config/app.config.js';
import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase, onDatabaseReady } from './db/mongoose.js';
import { seedDevelopmentAdmin } from './modules/admin/dev-admin-seed.js';
import { createRealtime } from './realtime/io.js';
import { createRealtimeState } from './realtime/state.js';
import { logger } from './utils/logger.js';

const realtimeState = createRealtimeState();
const app = createApp({ realtime: realtimeState });
const httpServer = createServer(app);
const realtime = createRealtime(httpServer, { state: realtimeState });

httpServer.listen(env.PORT, env.HOST, () => {
  logger.info(`Server listening on http://${env.HOST}:${env.PORT} (${env.NODE_ENV})`);
});

onDatabaseReady(seedDevelopmentAdmin);
connectDatabase();

let shuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;
  logger.info(`${signal} received, shutting down`);

  const forceExit = setTimeout(() => {
    logger.error('Forced shutdown after timeout');
    process.exit(1);
  }, appConfig.shutdown.forceExitAfterMs);
  forceExit.unref();

  try {
    await realtime.close();
    await disconnectDatabase();
    logger.info('Shutdown complete');
    process.exit(0);
  } catch (error) {
    logger.error({ err: error }, 'Error during shutdown');
    process.exit(1);
  }
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => {
  logger.error({ err: reason }, 'Unhandled promise rejection');
});
