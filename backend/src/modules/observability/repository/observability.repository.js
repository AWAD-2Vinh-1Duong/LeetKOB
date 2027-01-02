/**
 * The observability store (structured logs, trace spans, alert history), as the rest of the
 * app sees it. Two implementations exist: `observability.repository.memory.js` (tests) and
 * `observability.repository.postgres.js`. Only `src/container.js` may import an implementation.
 *
 * @typedef {'debug' | 'info' | 'warn' | 'error'} ObsLogLevel
 * @typedef {{
 *   id: string,
 *   time: string,
 *   level: ObsLogLevel,
 *   service: string,
 *   event: string,
 *   message: string,
 *   submissionId: string | null,
 *   requestId: string | null,
 *   traceId: string | null,
 *   fields: Record<string, unknown>,
 * }} ObsLog
 * @typedef {{
 *   time: string,
 *   level: ObsLogLevel,
 *   service: string,
 *   event: string,
 *   message: string,
 *   submissionId?: string | null,
 *   requestId?: string | null,
 *   traceId?: string | null,
 *   fields?: Record<string, unknown>,
 * }} NewObsLog
 * @typedef {{
 *   id: string,
 *   traceId: string,
 *   parentSpanId: string | null,
 *   name: string,
 *   service: string,
 *   submissionId: string | null,
 *   requestId: string | null,
 *   startedAt: string,
 *   endedAt: string,
 *   durationMs: number,
 *   status: 'ok' | 'error',
 *   attributes: Record<string, unknown>,
 * }} ObsSpan
 * @typedef {{
 *   rule: string,
 *   firedAt: string,
 *   value: number,
 *   threshold: number,
 *   message: string,
 * }} NewObsAlert
 * @typedef {NewObsAlert & { id: string }} ObsAlert
 * @typedef {{ total: number, clientErrors: number, serverErrors: number }} RequestStats
 * @typedef {{ durationMs: number, status: 'ok' | 'error' }} JudgeDuration
 * @typedef {{ total: number, unsure: number, passed: number, violations: number }} VerdictSummary
 * @typedef {{ count: number, errors: number, timeouts: number, durations: number[] }} ModelCallStats
 * @typedef {{ totalUsd: number, maxLabUsd: number }} SpendStats
 * @typedef {{
 *   submissionId?: string,
 *   requestId?: string,
 *   traceId?: string,
 *   level?: ObsLogLevel,
 *   limit?: number,
 * }} LogFilter
 * @typedef {{
 *   insertLog(log: NewObsLog): Promise<void>,
 *   findLogs(filter?: LogFilter): Promise<ObsLog[]>,
 *   insertSpan(span: ObsSpan): Promise<void>,
 *   findSpansBySubmission(submissionId: string): Promise<ObsSpan[]>,
 *   insertAlert(alert: NewObsAlert): Promise<ObsAlert>,
 *   lastAlertByRule(rule: string): Promise<ObsAlert | null>,
 *   modelFailureStats(since: Date, now: Date): Promise<{calls:number,failures:number}>,
 *   recentAlerts(limit: number, rule?:string): Promise<ObsAlert[]>,
 *   requestStats(since: Date): Promise<RequestStats>,
 *   judgeDurations(since: Date): Promise<JudgeDuration[]>,
 *   verdictSummary(since: Date): Promise<VerdictSummary>,
 *   modelCallStats(since: Date): Promise<ModelCallStats>,
 *   spendStats(): Promise<SpendStats>,
 * }} ObservabilityRepository
 */

export {};
