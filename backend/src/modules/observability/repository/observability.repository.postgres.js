/** @typedef {import('./observability.repository.js').ObsLog} ObsLog */
/** @typedef {import('./observability.repository.js').ObsSpan} ObsSpan */
/** @typedef {import('./observability.repository.js').ObsAlert} ObsAlert */

/** @param {Record<string, any>} row @returns {ObsLog} */
function mapLogRow(row) {
  return {
    id: String(row.id),
    time: new Date(row.time).toISOString(),
    level: row.level,
    service: String(row.service),
    event: String(row.event),
    message: String(row.message),
    submissionId: row.submissionId ? String(row.submissionId) : null,
    requestId: row.requestId ? String(row.requestId) : null,
    traceId: row.traceId ? String(row.traceId) : null,
    fields: row.fields && typeof row.fields === 'object' ? row.fields : {},
  };
}

/** @param {Record<string, any>} row @returns {ObsSpan} */
function mapSpanRow(row) {
  return {
    id: String(row.id),
    traceId: String(row.traceId),
    parentSpanId: row.parentSpanId ? String(row.parentSpanId) : null,
    name: String(row.name),
    service: String(row.service),
    submissionId: row.submissionId ? String(row.submissionId) : null,
    requestId: row.requestId ? String(row.requestId) : null,
    startedAt: new Date(row.startedAt).toISOString(),
    endedAt: new Date(row.endedAt).toISOString(),
    durationMs: Number(row.durationMs),
    status: row.status === 'error' ? 'error' : 'ok',
    attributes:
      row.attributes && typeof row.attributes === 'object'
        ? row.attributes
        : {},
  };
}

/** @param {Record<string, any>} row @returns {ObsAlert} */
function mapAlertRow(row) {
  return {
    id: String(row.id),
    rule: String(row.rule),
    firedAt: new Date(row.firedAt).toISOString(),
    value: Number(row.value),
    threshold: Number(row.threshold),
    message: String(row.message),
  };
}

export class PostgresObservabilityRepository {
  /** @param {{ pool: import('pg').Pool }} deps */
  constructor({ pool }) {
    this.pool = pool;
  }

  /** @type {import('./observability.repository.js').ObservabilityRepository['insertLog']} */
  async insertLog(log) {
    await this.pool.query(
      `INSERT INTO obs_logs (time, level, service, event, message, submission_id, request_id, trace_id, fields)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb)`,
      [
        log.time,
        log.level,
        log.service,
        log.event,
        log.message,
        log.submissionId ?? null,
        log.requestId ?? null,
        log.traceId ?? null,
        JSON.stringify(log.fields ?? {}),
      ],
    );
  }

  /** @type {import('./observability.repository.js').ObservabilityRepository['findLogs']} */
  async findLogs(filter = {}) {
    /** @type {string[]} */
    const clauses = [];
    /** @type {unknown[]} */
    const params = [];
    /** @param {string} sql @param {unknown} value */
    const add = (sql, value) => {
      params.push(value);
      clauses.push(sql.replace('?', `$${params.length}`));
    };
    if (filter.submissionId) add('submission_id = ?', filter.submissionId);
    if (filter.requestId) add('request_id = ?', filter.requestId);
    if (filter.traceId) add('trace_id = ?', filter.traceId);
    if (filter.level) add('level = ?', filter.level);
    const limit = filter.limit ?? 100;
    params.push(limit);
    const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
    const res = await this.pool.query(
      `SELECT id, time, level, service, event, message,
              submission_id AS "submissionId", request_id AS "requestId",
              trace_id AS "traceId", fields
       FROM obs_logs
       ${where}
       ORDER BY time DESC, id DESC
       LIMIT $${params.length}`,
      params,
    );
    return res.rows.map(mapLogRow);
  }

  /** @type {import('./observability.repository.js').ObservabilityRepository['insertSpan']} */
  async insertSpan(span) {
    await this.pool.query(
      `INSERT INTO obs_spans (
         id, trace_id, parent_span_id, name, service, submission_id, request_id,
         started_at, ended_at, duration_ms, status, attributes
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb)`,
      [
        span.id,
        span.traceId,
        span.parentSpanId,
        span.name,
        span.service,
        span.submissionId,
        span.requestId,
        span.startedAt,
        span.endedAt,
        span.durationMs,
        span.status,
        JSON.stringify(span.attributes ?? {}),
      ],
    );
  }

  /** @type {import('./observability.repository.js').ObservabilityRepository['findSpansBySubmission']} */
  async findSpansBySubmission(submissionId) {
    const res = await this.pool.query(
      `SELECT id, trace_id AS "traceId", parent_span_id AS "parentSpanId",
              name, service, submission_id AS "submissionId",
              request_id AS "requestId", started_at AS "startedAt",
              ended_at AS "endedAt", duration_ms AS "durationMs", status, attributes
       FROM obs_spans
       WHERE submission_id = $1
       ORDER BY started_at ASC, id ASC`,
      [submissionId],
    );
    return res.rows.map(mapSpanRow);
  }

  /** @type {import('./observability.repository.js').ObservabilityRepository['insertAlert']} */
  async insertAlert(alert) {
    const res = await this.pool.query(
      `INSERT INTO obs_alerts (rule, fired_at, value, threshold, message)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, rule, fired_at AS "firedAt", value, threshold, message`,
      [alert.rule, alert.firedAt, alert.value, alert.threshold, alert.message],
    );
    return mapAlertRow(res.rows[0]);
  }

  /** @type {import('./observability.repository.js').ObservabilityRepository['lastAlertByRule']} */
  async lastAlertByRule(rule) {
    const res = await this.pool.query(
      `SELECT id, rule, fired_at AS "firedAt", value, threshold, message
       FROM obs_alerts
       WHERE rule = $1
       ORDER BY fired_at DESC, id DESC
       LIMIT 1`,
      [rule],
    );
    return res.rows[0] ? mapAlertRow(res.rows[0]) : null;
  }

  /** @type {import('./observability.repository.js').ObservabilityRepository['recentAlerts']} */
  async recentAlerts(limit, rule) {
    const res = await this.pool.query(
      `SELECT id, rule, fired_at AS "firedAt", value, threshold, message
       FROM obs_alerts
       WHERE ($2::varchar IS NULL OR rule = $2)
       ORDER BY fired_at DESC, id DESC
       LIMIT $1`,
      [limit, rule ?? null],
    );
    return res.rows.map(mapAlertRow);
  }

  /** @type {import('./observability.repository.js').ObservabilityRepository['requestStats']} */
  async requestStats(since) {
    const res = await this.pool.query(
      `SELECT COUNT(*)::int AS total,
              COUNT(*) FILTER (
                WHERE COALESCE((fields->>'status')::int, 0) BETWEEN 400 AND 499
              )::int AS "clientErrors",
              COUNT(*) FILTER (
                WHERE COALESCE((fields->>'status')::int, 0) >= 500
              )::int AS "serverErrors"
       FROM obs_logs
       WHERE event = 'http.request' AND time >= $1::timestamptz`,
      [since.toISOString()],
    );
    const row = res.rows[0];
    return {
      total: Number(row.total),
      clientErrors: Number(row.clientErrors),
      serverErrors: Number(row.serverErrors),
    };
  }

  /** @type {import('./observability.repository.js').ObservabilityRepository['judgeDurations']} */
  async judgeDurations(since) {
    const res = await this.pool.query(
      `SELECT duration_ms AS "durationMs", status
       FROM obs_spans
       WHERE name = 'judge.total' AND ended_at >= $1::timestamptz
       ORDER BY started_at ASC`,
      [since.toISOString()],
    );
    return res.rows.map((row) => ({
      durationMs: Number(row.durationMs),
      status: row.status === 'error' ? 'error' : 'ok',
    }));
  }

  /** @type {import('./observability.repository.js').ObservabilityRepository['verdictSummary']} */
  async verdictSummary(since) {
    const res = await this.pool.query(
      `SELECT COALESCE(SUM(COALESCE((attributes->>'verdicts')::int, 0)), 0)::int AS total,
              COALESCE(SUM(COALESCE((attributes->>'unsure')::int, 0)), 0)::int AS unsure,
              COALESCE(SUM(COALESCE((attributes->>'passed')::int, 0)), 0)::int AS passed,
              COALESCE(SUM(COALESCE((attributes->>'violations')::int, 0)), 0)::int AS violations
       FROM obs_spans
       WHERE name = 'judge.save' AND ended_at >= $1::timestamptz`,
      [since.toISOString()],
    );
    const row = res.rows[0];
    return {
      total: Number(row.total),
      unsure: Number(row.unsure),
      passed: Number(row.passed),
      violations: Number(row.violations),
    };
  }

  /** @type {import('./observability.repository.js').ObservabilityRepository['modelFailureStats']} */
  async modelFailureStats(since, now) {
    const { rows } = await this.pool.query(
      `SELECT count(*)::int AS calls,
              (count(*) FILTER (WHERE attributes->>'outcome' IN ('timeout','schema','model-error')))::int AS failures
       FROM obs_spans
       WHERE name='model.call' AND started_at BETWEEN $1 AND $2`,
      [since, now],
    );
    return { calls: Number(rows[0].calls), failures: Number(rows[0].failures) };
  }

  /** @type {import('./observability.repository.js').ObservabilityRepository['modelCallStats']} */
  async modelCallStats(since) {
    const res = await this.pool.query(
      `SELECT duration_ms AS "durationMs", COALESCE(attributes->>'outcome', 'unknown') AS outcome
       FROM obs_spans
       WHERE name = 'model.call' AND started_at >= $1::timestamptz
       ORDER BY started_at ASC, id ASC`,
      [since.toISOString()],
    );
    const durations = [];
    let errors = 0;
    let timeouts = 0;
    for (const row of res.rows) {
      durations.push(Number(row.durationMs));
      if (row.outcome === 'timeout') timeouts += 1;
      else if (row.outcome !== 'ok') errors += 1;
    }
    return { count: durations.length, errors, timeouts, durations };
  }

  /** @type {import('./observability.repository.js').ObservabilityRepository['spendStats']} */
  async spendStats() {
    const totalRes = await this.pool.query(
      `SELECT COALESCE(SUM(COALESCE((attributes->>'costUsd')::numeric, 0)), 0) AS "totalUsd"
       FROM obs_spans
       WHERE name = 'model.call'`,
    );
    const maxRes = await this.pool.query(
      `SELECT COALESCE(MAX(total), 0) AS "maxLabUsd"
       FROM (
         SELECT SUM(COALESCE((attributes->>'costUsd')::numeric, 0)) AS total
         FROM obs_spans
         WHERE name = 'model.call'
         GROUP BY COALESCE(attributes->>'labId', 'unknown')
       ) per_lab`,
    );
    return {
      totalUsd: Number(totalRes.rows[0].totalUsd),
      maxLabUsd: Number(maxRes.rows[0].maxLabUsd),
    };
  }
}
