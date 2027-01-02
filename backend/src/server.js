import pino from 'pino';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { createPool } from './shared/db.js';

const config = loadConfig(process.env);
const logger = pino({ level: config.logLevel });
const pool = createPool(config.databaseUrl);
const costCap = Number(process.env.LLM_COST_CAP_PER_LAB_USD);
const app = createApp({
  jwtSecret: config.jwtSecret,
  versionInfo: config.versionInfo,
  pool,
  logger,
  modelWindowMinutes: config.obsModelWindowMinutes,
  modelFailureThreshold: config.obsModelFailureThreshold,
  sloThresholdSeconds: config.obsSloThresholdSeconds,
  costCapPerLabUsd: costCap > 0 ? costCap : null,
});

// The alert monitor runs in the API process so queued jobs still alert when the worker is
// down or busy.
const stopAlertMonitor = app.locals.observability.startAlertMonitor();

const server = app.listen(config.port, () => {
  logger.info({ port: config.port }, 'LeeTKOB is listening');
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    logger.info({ signal }, 'Shutting down');
    stopAlertMonitor();
    server.close(() => pool.end().finally(() => process.exit(0)));
    // Event streams never end by themselves; their clients connect again after a restart.
    setTimeout(() => server.closeAllConnections(), 3000).unref();
  });
}
