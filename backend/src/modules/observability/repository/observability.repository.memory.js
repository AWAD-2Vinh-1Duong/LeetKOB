/** @typedef {import('./observability.repository.js').ObsLog} ObsLog */
/** @typedef {import('./observability.repository.js').ObsSpan} ObsSpan */
/** @typedef {import('./observability.repository.js').ObsAlert} ObsAlert */
/** @typedef {import('./observability.repository.js').ObservabilityRepository} ObservabilityRepository */

// shortcut: in-memory observability store for tests; the app uses PostgresObservabilityRepository.
export class InMemoryObservabilityRepository {
  constructor() {
    /** @type {ObsLog[]} */
    this.logs = [];
    /** @type {Map<string, ObsSpan>} */
    this.spans = new Map();
    /** @type {ObsAlert[]} */
    this.alerts = [];
    this.nextLogId = 1;
    this.nextAlertId = 1;
  }

  /** @type {ObservabilityRepository['insertLog']} */
  async insertLog(log) {
    this.logs.push({
      id: String(this.nextLogId++),
      time: log.time,
      level: log.level,
      service: log.service,
      event: log.event,
      message: log.message,
      submissionId: log.submissionId ?? null,
      requestId: log.requestId ?? null,
      traceId: log.traceId ?? null,
      fields: { ...(log.fields ?? {}) },
    });
  }

  /** @type {ObservabilityRepository['findLogs']} */
  async findLogs(filter = {}) {
    const limit = filter.limit ?? 100;
    return this.logs
      .filter((log) => {
        if (filter.submissionId && log.submissionId !== filter.submissionId)
          return false;
        if (filter.requestId && log.requestId !== filter.requestId)
          return false;
        if (filter.traceId && log.traceId !== filter.traceId) return false;
        if (filter.level && log.level !== filter.level) return false;
        return true;
      })
      .sort(
        (a, b) => b.time.localeCompare(a.time) || Number(b.id) - Number(a.id),
      )
      .slice(0, limit)
      .map((log) => ({ ...log, fields: { ...log.fields } }));
  }

  /** @type {ObservabilityRepository['insertSpan']} */
  async insertSpan(span) {
    this.spans.set(span.id, {
      ...span,
      attributes: { ...span.attributes },
    });
  }

  /** @type {ObservabilityRepository['findSpansBySubmission']} */
  async findSpansBySubmission(submissionId) {
    return [...this.spans.values()]
      .filter((span) => span.submissionId === submissionId)
      .sort(
        (a, b) =>
          a.startedAt.localeCompare(b.startedAt) || a.id.localeCompare(b.id),
      )
      .map((span) => ({ ...span, attributes: { ...span.attributes } }));
  }

  /** @type {ObservabilityRepository['insertAlert']} */
  async insertAlert(alert) {
    const saved = { id: String(this.nextAlertId++), ...alert };
    this.alerts.push(saved);
    return { ...saved };
  }

  /** @type {ObservabilityRepository['lastAlertByRule']} */
  async lastAlertByRule(rule) {
    const found = this.alerts
      .filter((alert) => alert.rule === rule)
      .sort(
        (a, b) =>
          b.firedAt.localeCompare(a.firedAt) || Number(b.id) - Number(a.id),
      )[0];
    return found ? { ...found } : null;
  }

  /** @type {ObservabilityRepository['recentAlerts']} */
  async recentAlerts(limit, rule) {
    return this.alerts
      .filter((a) => rule === undefined || a.rule === rule)
      .sort(
        (a, b) =>
          b.firedAt.localeCompare(a.firedAt) || Number(b.id) - Number(a.id),
      )
      .slice(0, limit)
      .map((alert) => ({ ...alert }));
  }

  /** @type {ObservabilityRepository['requestStats']} */
  async requestStats(since) {
    const sinceIso = since.toISOString();
    /** @type {import('./observability.repository.js').RequestStats} */
    const stats = { total: 0, clientErrors: 0, serverErrors: 0 };
    for (const log of this.logs) {
      if (log.event !== 'http.request' || log.time < sinceIso) continue;
      const status = Number(log.fields.status ?? 0);
      stats.total += 1;
      if (status >= 400 && status <= 499) stats.clientErrors += 1;
      if (status >= 500) stats.serverErrors += 1;
    }
    return stats;
  }

  /** @type {ObservabilityRepository['judgeDurations']} */
  async judgeDurations(since) {
    const sinceIso = since.toISOString();
    return [...this.spans.values()]
      .filter((span) => span.name === 'judge.total' && span.endedAt >= sinceIso)
      .map((span) => ({ durationMs: span.durationMs, status: span.status }));
  }

  /** @type {ObservabilityRepository['verdictSummary']} */
  async verdictSummary(since) {
    const sinceIso = since.toISOString();
    const summary = { total: 0, unsure: 0, passed: 0, violations: 0 };
    for (const span of this.spans.values()) {
      if (span.name !== 'judge.save' || span.endedAt < sinceIso) continue;
      summary.total += Number(span.attributes.verdicts ?? 0);
      summary.unsure += Number(span.attributes.unsure ?? 0);
      summary.passed += Number(span.attributes.passed ?? 0);
      summary.violations += Number(span.attributes.violations ?? 0);
    }
    return summary;
  }

  /** @type {ObservabilityRepository['modelFailureStats']} */
  async modelFailureStats(since, now) {
    const from = since.toISOString();
    const to = now.toISOString();
    let calls = 0;
    let failures = 0;
    for (const span of this.spans.values()) {
      if (
        span.name !== 'model.call' ||
        span.startedAt < from ||
        span.startedAt > to
      )
        continue;
      calls++;
      if (
        ['timeout', 'schema', 'model-error'].includes(
          String(span.attributes.outcome),
        )
      )
        failures++;
    }
    return { calls, failures };
  }

  /** @type {ObservabilityRepository['modelCallStats']} */
  async modelCallStats(since) {
    const sinceIso = since.toISOString();
    const durations = [];
    let errors = 0;
    let timeouts = 0;
    for (const span of this.spans.values()) {
      if (span.name !== 'model.call' || span.startedAt < sinceIso) continue;
      durations.push(span.durationMs);
      const outcome = String(span.attributes.outcome ?? 'unknown');
      if (outcome === 'timeout') timeouts += 1;
      else if (outcome !== 'ok') errors += 1;
    }
    return { count: durations.length, errors, timeouts, durations };
  }

  /** @type {ObservabilityRepository['spendStats']} */
  async spendStats() {
    let totalUsd = 0;
    /** @type {Map<string, number>} */
    const byLab = new Map();
    for (const span of this.spans.values()) {
      if (span.name !== 'model.call') continue;
      const cost = Number(span.attributes.costUsd ?? 0);
      totalUsd += cost;
      const lab = String(span.attributes.labId ?? 'unknown');
      byLab.set(lab, (byLab.get(lab) ?? 0) + cost);
    }
    return {
      totalUsd,
      maxLabUsd: Math.max(0, ...byLab.values()),
    };
  }
}
