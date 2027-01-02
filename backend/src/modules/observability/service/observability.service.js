/** @typedef {import('../repository/observability.repository.js').ObsLog} ObsLog */
/** @typedef {import('../repository/observability.repository.js').ObsLogLevel} ObsLogLevel */
/** @typedef {import('../repository/observability.repository.js').ObsSpan} ObsSpan */
/** @typedef {import('../repository/observability.repository.js').ObsAlert} ObsAlert */
/** @typedef {import('../repository/observability.repository.js').ObservabilityRepository} ObservabilityRepository */
/** @typedef {import('../repository/observability.repository.js').LogFilter} LogFilter */
/** @typedef {import('../repository/observability.repository.js').JudgeDuration} JudgeDuration */

import { randomSpanId } from '../../../shared/trace.js';
import { sanitizeFields, sanitizeLogText } from './log-redaction.js';
import { msToSeconds, percentile, round } from './observability-metrics.js';

export const SLO_ID = 'judge-within-60s';
export const ALERT_RULE = 'judge-slo-breach';
const MODEL_RULE = 'model-failure-rate';
const SLO_TARGET = 0.95;
const REQUESTS_WINDOW_MS = 15 * 60_000;
const HISTORY_WINDOW_MS = 24 * 60 * 60_000;
const RECENT_ALERTS_LIMIT = 20;
const CHECKS_WINDOW_MS = 15 * 60_000;

/**
 * @typedef {{
 *   time?: string,
 *   level?: ObsLogLevel,
 *   service: string,
 *   event: string,
 *   message: string,
 *   submissionId?: string | null,
 *   requestId?: string | null,
 *   traceId?: string | null,
 *   fields?: Record<string, unknown>,
 * }} LogInput
 * @typedef {{
 *   id?: string,
 *   traceId: string,
 *   parentSpanId?: string | null,
 *   name: string,
 *   service: string,
 *   submissionId?: string | null,
 *   requestId?: string | null,
 *   startedAt: string,
 *   endedAt: string,
 *   durationMs: number,
 *   status?: 'ok' | 'error',
 *   attributes?: Record<string, unknown>,
 * }} SpanInput
 */

export class ObservabilityService {
  /**
   * @param {{
   *   repository: ObservabilityRepository,
   *   judgeJobsRepository?: Pick<import('../../grading/repository/judge-jobs.repository.js').JudgeJobsRepository, 'queueStats'>,
   *   logger?: import('pino').Logger | null,
   *   now?: () => Date,
   *   sloThresholdSeconds?: number,
   *   modelFailureThreshold?: number,
   *   modelWindowMinutes?: number,
   *   costCapPerLabUsd?: number | null,
   *   alertCooldownMs?: number,
   * }} deps
   */
  constructor({
    repository,
    judgeJobsRepository,
    logger = null,
    now = () => new Date(),
    sloThresholdSeconds = 60,
    modelWindowMinutes = 15,
    modelFailureThreshold = 0.2,
    costCapPerLabUsd = null,
    alertCooldownMs = 60_000,
  }) {
    this.repository = repository;
    this.judgeJobsRepository = judgeJobsRepository;
    this.logger = logger;
    this.now = now;
    this.modelWindowMinutes = modelWindowMinutes;
    this.modelFailureThreshold = modelFailureThreshold;
    this.sloThresholdSeconds = sloThresholdSeconds;
    this.costCapPerLabUsd = costCapPerLabUsd;
    this.alertCooldownMs = alertCooldownMs;
  }

  /**
   * Persists one sanitized structured log row and mirrors it to the pino stream.
   * Never throws: logging must not break the request or the judge.
   * @param {LogInput} input
   */
  async recordLog(input) {
    const time = input.time ?? this.now().toISOString();
    const level = input.level ?? 'info';
    const entry = {
      time,
      level,
      service: sanitizeLogText(input.service),
      event: sanitizeLogText(input.event),
      message: sanitizeLogText(input.message),
      submissionId: input.submissionId
        ? sanitizeLogText(input.submissionId)
        : null,
      requestId: input.requestId ? sanitizeLogText(input.requestId) : null,
      traceId: input.traceId ? sanitizeLogText(input.traceId) : null,
      fields: sanitizeFields(input.fields),
    };
    this.#emitPino(
      level,
      {
        service: entry.service,
        event: entry.event,
        submissionId: entry.submissionId,
        requestId: entry.requestId,
        traceId: entry.traceId,
        ...entry.fields,
      },
      entry.message,
    );
    try {
      await this.repository.insertLog(entry);
    } catch (err) {
      this.#emitPino(
        'warn',
        {
          service: 'observability',
          event: 'log.write-failed',
          error: err instanceof Error ? err.message : 'unknown',
        },
        'Could not persist log row',
      );
    }
  }

  /**
   * Persists one sanitized trace span. Never throws.
   * @param {SpanInput} input
   */
  async recordSpan(input) {
    /** @type {ObsSpan} */
    const span = {
      id: input.id ?? randomSpanId(),
      traceId: sanitizeLogText(input.traceId),
      parentSpanId: input.parentSpanId ?? null,
      name: sanitizeLogText(input.name),
      service: sanitizeLogText(input.service),
      submissionId: input.submissionId
        ? sanitizeLogText(input.submissionId)
        : null,
      requestId: input.requestId ? sanitizeLogText(input.requestId) : null,
      startedAt: input.startedAt,
      endedAt: input.endedAt,
      durationMs: Math.max(0, Number(input.durationMs) || 0),
      status: input.status ?? 'ok',
      attributes: sanitizeFields(input.attributes),
    };
    try {
      await this.repository.insertSpan(span);
    } catch (err) {
      this.#emitPino(
        'warn',
        {
          service: 'observability',
          event: 'span.write-failed',
          error: err instanceof Error ? err.message : 'unknown',
        },
        'Could not persist trace span',
      );
    }
  }

  /**
   * @param {LogFilter} [filter]
   * @returns {Promise<ObsLog[]>}
   */
  async getLogs(filter = {}) {
    const limit = Math.min(200, Math.max(1, filter.limit ?? 100));
    return this.repository.findLogs({
      ...(filter.submissionId ? { submissionId: filter.submissionId } : {}),
      ...(filter.requestId ? { requestId: filter.requestId } : {}),
      ...(filter.traceId ? { traceId: filter.traceId } : {}),
      ...(filter.level ? { level: filter.level } : {}),
      limit,
    });
  }

  /**
   * @param {string} submissionId
   */
  async getTrace(submissionId) {
    const all = await this.repository.findSpansBySubmission(submissionId);
    if (all.length === 0) {
      return {
        submissionId,
        traceId: null,
        startedAt: null,
        durationMs: 0,
        spans: [],
      };
    }
    // A pre-migration retry can have more than one judging trace; show the latest. Later
    // requests about the submission (an appeal, a correction) have traces of their own.
    const judging = all.filter((span) => span.service === 'worker');
    const traceId = /** @type {typeof all[number]} */ (
      judging.at(-1) ?? all.at(-1)
    ).traceId;
    const spans = all
      .filter((span) => span.traceId === traceId)
      .sort(
        (a, b) =>
          a.startedAt.localeCompare(b.startedAt) || a.id.localeCompare(b.id),
      );
    const startedAt = spans.reduce(
      (min, span) => (span.startedAt < min ? span.startedAt : min),
      spans[0].startedAt,
    );
    const endedAt = spans.reduce(
      (max, span) => (span.endedAt > max ? span.endedAt : max),
      spans[0].endedAt,
    );
    return {
      submissionId,
      traceId,
      startedAt,
      durationMs: Math.max(
        0,
        new Date(endedAt).getTime() - new Date(startedAt).getTime(),
      ),
      spans,
    };
  }

  async getOverview() {
    const now = this.now();
    const sinceRequests = new Date(now.getTime() - REQUESTS_WINDOW_MS);
    const sinceHistory = new Date(now.getTime() - HISTORY_WINDOW_MS);
    const thresholdSeconds = this.sloThresholdSeconds;

    const [
      requests,
      queue,
      judgeSamples,
      recentSamples,
      verdicts,
      model,
      spend,
      history,
      modelHistory,
      modelStatus,
    ] = await Promise.all([
      this.repository.requestStats(sinceRequests),
      this.judgeJobsRepository
        ? this.judgeJobsRepository.queueStats(now)
        : Promise.resolve({ depth: 0, oldestAgeSeconds: 0 }),
      this.repository.judgeDurations(sinceHistory),
      this.repository.judgeDurations(sinceRequests),
      this.repository.verdictSummary(sinceHistory),
      this.repository.modelCallStats(sinceHistory),
      this.repository.spendStats(),
      this.repository.recentAlerts(RECENT_ALERTS_LIMIT, ALERT_RULE),
      this.repository.recentAlerts(RECENT_ALERTS_LIMIT, MODEL_RULE),
      this.#modelStatus(now),
    ]);

    const judgeDurations = judgeSamples
      .filter((sample) => sample.status === 'ok')
      .map((sample) => sample.durationMs);
    const recentDurations = recentSamples
      .filter((sample) => sample.status === 'ok')
      .map((sample) => sample.durationMs);
    const judgeP95 = percentile(judgeDurations, 0.95);
    const recentP95 = msToSeconds(percentile(recentDurations, 0.95)) ?? 0;
    const breachValue = Math.max(recentP95, queue.oldestAgeSeconds);
    const withinThreshold = judgeSamples.filter(
      (sample) =>
        sample.status === 'ok' && sample.durationMs <= thresholdSeconds * 1000,
    ).length;
    const attainment =
      judgeSamples.length > 0
        ? round(withinThreshold / judgeSamples.length, 4)
        : null;

    return {
      generatedAt: now.toISOString(),
      windows: { requestsMinutes: 15, historyHours: 24 },
      requests: {
        total: requests.total,
        perMinute: round(requests.total / 15, 2),
        clientErrors: requests.clientErrors,
        serverErrors: requests.serverErrors,
      },
      queue: {
        depth: queue.depth,
        oldestAgeSeconds: round(queue.oldestAgeSeconds, 3),
      },
      judge: {
        count: judgeSamples.length,
        p50Seconds: msToSeconds(percentile(judgeDurations, 0.5)),
        p95Seconds: msToSeconds(judgeP95),
      },
      model: {
        count: model.count,
        errors: model.errors,
        timeouts: model.timeouts,
        p50Seconds: msToSeconds(percentile(model.durations, 0.5)),
        p95Seconds: msToSeconds(percentile(model.durations, 0.95)),
      },
      unsure: {
        total: verdicts.total,
        unsure: verdicts.unsure,
        share:
          verdicts.total > 0
            ? round(verdicts.unsure / verdicts.total, 4)
            : null,
      },
      spend: {
        totalUsd: round(spend.totalUsd, 6),
        maxLabUsd: round(spend.maxLabUsd, 6),
        capPerLabUsd: this.costCapPerLabUsd,
        overCap:
          this.costCapPerLabUsd === null
            ? false
            : spend.maxLabUsd >= this.costCapPerLabUsd,
      },
      slo: {
        id: SLO_ID,
        description: `95% of submissions receive a final judge result within ${thresholdSeconds} seconds of acceptance.`,
        target: SLO_TARGET,
        thresholdSeconds,
        samples: judgeSamples.length,
        withinThreshold,
        attainment,
        met: attainment === null ? null : attainment >= SLO_TARGET,
      },
      modelAlert: {
        ...modelStatus,
        lastFiredAt: modelHistory[0]?.firedAt ?? null,
        history: modelHistory,
      },
      alert: {
        rule: ALERT_RULE,
        description:
          'Fires when judge p95 latency or the oldest queued job age exceeds the SLO threshold.',
        thresholdSeconds,
        comparison: '>',
        breached: breachValue > thresholdSeconds,
        lastFiredAt: history[0]?.firedAt ?? null,
        history,
      },
    };
  }

  /**
   * Evaluates the SLO alert once. When breached (and outside the 60s cooldown) it writes
   * one alert row and one error log row with the same timestamp.
   * @returns {Promise<ObsAlert | null>}
   */
  async checkSloAlert() {
    const now = this.now();
    const since = new Date(now.getTime() - CHECKS_WINDOW_MS);
    const [samples, queue] = await Promise.all([
      this.repository.judgeDurations(since),
      this.judgeJobsRepository
        ? this.judgeJobsRepository.queueStats(now)
        : Promise.resolve({ depth: 0, oldestAgeSeconds: 0 }),
    ]);
    const durations = samples
      .filter((sample) => sample.status === 'ok')
      .map((sample) => sample.durationMs);
    const p95Seconds = msToSeconds(percentile(durations, 0.95)) ?? 0;
    const oldestAgeSeconds = round(queue.oldestAgeSeconds, 3);
    const value = round(Math.max(p95Seconds, oldestAgeSeconds), 3);
    if (value <= this.sloThresholdSeconds) return null;

    const message = `SLO alert: judge p95 ${p95Seconds}s and oldest queued job ${oldestAgeSeconds}s exceed ${this.sloThresholdSeconds}s.`;
    return this.#fire(
      now,
      ALERT_RULE,
      value,
      this.sloThresholdSeconds,
      message,
      { p95Seconds, oldestAgeSeconds, queueDepth: queue.depth },
    );
  }

  /** @param {Date} now */
  async #modelStatus(now) {
    const windowMinutes = this.modelWindowMinutes;
    const threshold = this.modelFailureThreshold;
    const since = new Date(now.getTime() - windowMinutes * 60000);
    const { calls, failures } = await this.repository.modelFailureStats(
      since,
      now,
    );
    const rate = calls ? failures / calls : null;
    return {
      rule: MODEL_RULE,
      windowMinutes,
      threshold,
      calls,
      failures,
      rate,
      breached: rate !== null && rate > threshold,
    };
  }

  async checkModelAlert() {
    const now = this.now();
    const { rule, windowMinutes, threshold, calls, failures, rate, breached } =
      await this.#modelStatus(now);
    if (!breached || rate === null) return null;
    const message = `Model failures: ${failures} of ${calls} calls in the last ${windowMinutes} min exceeded the ${round(threshold * 100)}% failure threshold.`;
    return this.#fire(now, rule, rate, threshold, message, {
      windowMinutes,
      calls,
      failures,
    });
  }

  /**
   * @param {Date} now
   * @param {string} rule
   * @param {number} value
   * @param {number} threshold
   * @param {string} message
   * @param {Record<string,number>} fields
   */
  async #fire(now, rule, value, threshold, message, fields) {
    const last = await this.repository.lastAlertByRule(rule);
    if (
      last &&
      now.getTime() - new Date(last.firedAt).getTime() < this.alertCooldownMs
    )
      return null;
    const firedAt = now.toISOString();
    const alert = await this.repository.insertAlert({
      rule,
      firedAt,
      value,
      threshold,
      message,
    });
    await this.recordLog({
      time: firedAt,
      level: 'error',
      service: 'api',
      event: 'alert.fired',
      message,
      fields: { rule, value, threshold, ...fields },
    });
    return alert;
  }

  /**
   * Runs both alert checks on a timer, independent of worker jobs, so a dead or busy
   * worker still fires the queue-age alert. Returns the stop function.
   * @param {number} [intervalMs]
   */
  startAlertMonitor(intervalMs = 5_000) {
    const timer = setInterval(() => {
      Promise.all([this.checkSloAlert(), this.checkModelAlert()]).catch(
        (err) => {
          this.#emitPino(
            'warn',
            {
              service: 'observability',
              event: 'alert.check-failed',
              error: err instanceof Error ? err.message : 'unknown',
            },
            'Could not evaluate an alert',
          );
        },
      );
    }, intervalMs);
    timer.unref?.();
    return () => clearInterval(timer);
  }

  /**
   * @param {ObsLogLevel} level
   * @param {Record<string, unknown>} payload
   * @param {string} message
   */
  #emitPino(level, payload, message) {
    const logger = this.logger;
    if (!logger) return;
    try {
      if (level === 'error') logger.error(payload, message);
      else if (level === 'warn') logger.warn(payload, message);
      else if (level === 'debug') logger.debug(payload, message);
      else logger.info(payload, message);
    } catch {
      return;
    }
  }
}
