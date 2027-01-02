import { readFileSync } from 'node:fs';

const packageVersion = /** @type {{ version?: string }} */ (
  JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
).version;

/** @param {Record<string, string | undefined>} env */
export function loadVersion(env) {
  return {
    commit: env.APP_COMMIT_SHA?.trim() || 'dev',
    version: env.APP_VERSION?.trim() || packageVersion || '0.0.0',
    tag: env.APP_TAG?.trim() || '',
  };
}

/**
 * Reads the settings the server needs from the environment, once, at start-up.
 * Everything else receives its settings through the container, never from `process.env`.
 * @param {Record<string, string | undefined>} env
 * @returns {{ jwtSecret: string, databaseUrl: string, port: number, logLevel: string, obsSloThresholdSeconds: number, obsModelWindowMinutes: number, obsModelFailureThreshold: number, versionInfo: { commit: string, version: string, tag: string } }}
 */
export function loadConfig(env) {
  const jwtSecret = env.JWT_SECRET;
  if (!jwtSecret || jwtSecret.length < 32) {
    throw new Error(
      'JWT_SECRET is required and must be at least 32 characters.',
    );
  }
  const databaseUrl = env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is required.');
  const port = env.PORT ? Number(env.PORT) : 3000;
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new Error('PORT must be an integer between 1 and 65535.');
  }
  const rawSlo = env.OBS_SLO_THRESHOLD_SECONDS;
  const obsSloThresholdSeconds =
    rawSlo === undefined || rawSlo === '' ? 60 : Number(rawSlo);
  if (!Number.isFinite(obsSloThresholdSeconds) || obsSloThresholdSeconds <= 0) {
    throw new Error('OBS_SLO_THRESHOLD_SECONDS must be a positive number.');
  }
  const obsModelWindowMinutes = Number(
    env.OBS_MODEL_WINDOW_MINUTES?.trim() || 15,
  );
  const obsModelFailureThreshold = Number(
    env.OBS_MODEL_FAILURE_THRESHOLD?.trim() || 0.2,
  );
  if (
    !Number.isInteger(obsModelWindowMinutes) ||
    obsModelWindowMinutes < 1 ||
    obsModelWindowMinutes > 1440
  ) {
    throw new Error(
      'OBS_MODEL_WINDOW_MINUTES must be an integer from 1 to 1440.',
    );
  }
  if (
    !Number.isFinite(obsModelFailureThreshold) ||
    obsModelFailureThreshold < 0 ||
    obsModelFailureThreshold > 1
  ) {
    throw new Error(
      'OBS_MODEL_FAILURE_THRESHOLD must be a fraction from 0 to 1.',
    );
  }
  return {
    obsModelWindowMinutes,
    obsModelFailureThreshold,
    versionInfo: loadVersion(env),
    jwtSecret,
    databaseUrl,
    port,
    logLevel: env.LOG_LEVEL || 'info',
    obsSloThresholdSeconds,
  };
}
