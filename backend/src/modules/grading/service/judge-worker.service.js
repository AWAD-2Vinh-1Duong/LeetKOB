import { JOB_LEASE_MS } from '../repository/judge-jobs.repository.js';
import { randomUUID } from 'node:crypto';
import { decideConstraint } from './hard-rules.js';
import {
  parseTraceparent,
  randomSpanId,
  randomTraceId,
} from '../../../shared/trace.js';

/** @typedef {import('../repository/judge-jobs.repository.js').JudgeJob} JudgeJob */
/** @typedef {import('../repository/judge-jobs.repository.js').VerdictInput} VerdictInput */
/** @typedef {import('../repository/judge-jobs.repository.js').JobSubmissionContext} JobSubmissionContext */
/** @typedef {import('./constraint-judge.js').CallRecord} CallRecord */
/** @typedef {import('./sandbox-runner.js').SandboxResult} SandboxResult */
/** @typedef {(req: { source: string, input?: string }) => Promise<SandboxResult>} SandboxRunner */
/** @typedef {{ judge(input: {
 *   statement: string,
 *   constraints: Array<{ id: string, text: string }>,
 *   source: string,
 *   identity?: import('./sanitize.js').Identity,
 * }): Promise<{ verdicts: import('./constraint-judge.js').JudgeVerdict[], call: CallRecord | null }> }} Judge */
/** @typedef {(ctx: JobSubmissionContext) => Promise<{ verdicts: VerdictInput[], call?: CallRecord | null, accepted?: boolean }>} SubmissionEvaluator */
/** @typedef {{ info: (...args: any[]) => void, error: (...args: any[]) => void }} WorkerLogger */
/** @typedef {{
 *   recordLog(entry: Record<string, any>): Promise<void>,
 *   recordSpan(span: Record<string, any>): Promise<void>,
 *   maybeCheckSloAlert(): Promise<unknown>,
 * }} ObservabilityLike */
/** @typedef {{ traceId: string, parentSpanId: string | null, requestId: string | null }} JobTrace */

/** @param {string} text */
const normalizeOutput = (text) => text.replace(/\r\n/g, '\n').trimEnd();

export class JudgeWorkerService {
  /**
   * @param {{
   *   judgeJobsRepository: import('../repository/judge-jobs.repository.js').JudgeJobsRepository,
   *   judge?: Judge | null,
   *   sandboxRunner?: SandboxRunner | null,
   *   evaluator?: SubmissionEvaluator,
   *   workerId?: string,
   *   pollIntervalMs?: number,
   *   costCapUsd?: number | null,
   *   logger?: WorkerLogger,
   *   observability?: ObservabilityLike | null,
   *   now?: () => Date,
   * }} deps
   */
  constructor({
    judgeJobsRepository,
    judge = null,
    sandboxRunner = null,
    evaluator,
    workerId = `worker-${randomUUID()}`,
    pollIntervalMs = 500,
    costCapUsd = null,
    logger = { info: () => {}, error: () => {} },
    observability = null,
    now = () => new Date(),
  }) {
    this.judgeJobsRepository = judgeJobsRepository;
    this.judge = judge;
    this.sandboxRunner = sandboxRunner;
    this.evaluator = evaluator;
    this.workerId = workerId;
    this.pollIntervalMs = pollIntervalMs;
    this.costCapUsd = costCapUsd;
    this.logger = logger;
    this.observability = observability;
    this.now = now;
    this.running = false;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this.timer = null;
    /** @type {Promise<void> | null} */
    this.inFlight = null;
  }

  /**
   * Claims and processes at most one queued job. Returns the processed job info, or null if queue is empty.
   * @returns {Promise<{ job: JudgeJob, outcome: 'completed' | 'failed' } | null>}
   */
  async runOnce() {
    const claimStart = this.now();
    const job = await this.judgeJobsRepository.claimNext(
      this.workerId,
      claimStart,
    );
    if (!job) return null;
    const claimedAt = this.now();
    const trace = this.#traceFor(job);
    const jobSpanId = randomSpanId();
    const log = this.#childLogger(trace, job);
    let outcome = 'completed';
    const renewal = setInterval(() => {
      this.judgeJobsRepository
        .renewJob(job.id, this.workerId, this.now())
        .catch((err) => log.error({ err }, 'Could not renew the job lease'));
    }, JOB_LEASE_MS / 6);
    renewal.unref();

    try {
      if (this.observability) {
        await this.observability.recordSpan({
          traceId: trace.traceId,
          parentSpanId: jobSpanId,
          name: 'queue.claim',
          service: 'worker',
          submissionId: job.submissionId,
          requestId: trace.requestId,
          startedAt: claimStart.toISOString(),
          endedAt: claimedAt.toISOString(),
          durationMs: Math.max(0, claimedAt.getTime() - claimStart.getTime()),
          attributes: { workerId: this.workerId },
        });
        await this.observability.recordLog({
          service: 'worker',
          event: 'worker.job.started',
          message: 'Judge job claimed',
          submissionId: job.submissionId,
          requestId: trace.requestId,
          traceId: trace.traceId,
          fields: { jobId: job.id, attempt: job.attempts },
        });
      }

      const ctx = await this.judgeJobsRepository.getSubmissionContext(
        job.submissionId,
      );
      if (!ctx) {
        throw new Error(
          `Submission context not found for submission ${job.submissionId}`,
        );
      }

      const { verdicts, call, accepted } = this.evaluator
        ? await this.evaluator(ctx)
        : await this.#evaluateDefault(ctx, trace, jobSpanId, log);

      if (call) {
        await this.judgeJobsRepository.recordLlmCall(ctx.submission.id, call);
      }

      // Guardrail: worker verdicts are never reviewed and carry 0 deduction until TA review.
      const safeVerdicts = verdicts.map((v) => ({
        constraintId: v.constraintId,
        verdict: v.verdict,
        evidence: v.evidence,
        ...(v.verdict === 'unsure' && v.reason ? { reason: v.reason } : {}),
        deduction: 0,
      }));

      const saveStart = this.now();
      await this.judgeJobsRepository.completeJob(
        job.id,
        job.submissionId,
        safeVerdicts,
        this.now(),
        accepted ?? null,
      );
      const saveEnd = this.now();
      const counts = {
        verdicts: safeVerdicts.length,
        unsure: safeVerdicts.filter((v) => v.verdict === 'unsure').length,
        passed: safeVerdicts.filter((v) => v.verdict === 'pass').length,
        violations: safeVerdicts.filter((v) => v.verdict === 'violation')
          .length,
      };
      if (this.observability) {
        await this.observability.recordSpan({
          traceId: trace.traceId,
          parentSpanId: jobSpanId,
          name: 'judge.save',
          service: 'worker',
          submissionId: job.submissionId,
          requestId: trace.requestId,
          startedAt: saveStart.toISOString(),
          endedAt: saveEnd.toISOString(),
          durationMs: Math.max(0, saveEnd.getTime() - saveStart.getTime()),
          attributes: counts,
        });
        await this.observability.recordLog({
          service: 'worker',
          event: 'verdicts.saved',
          message: 'Judge verdicts saved',
          submissionId: job.submissionId,
          requestId: trace.requestId,
          traceId: trace.traceId,
          fields: counts,
        });
      }
      log.info(
        {
          workerId: this.workerId,
          jobId: job.id,
          submissionId: job.submissionId,
          requestId: trace.requestId,
          traceId: trace.traceId,
          verdicts: safeVerdicts.length,
        },
        'Judge job completed',
      );
      return { job, outcome: 'completed' };
    } catch (err) {
      outcome = 'failed';
      log.error(
        {
          err,
          workerId: this.workerId,
          jobId: job.id,
          submissionId: job.submissionId,
          requestId: trace.requestId,
          traceId: trace.traceId,
        },
        'Judge job failed',
      );
      if (this.observability) {
        await this.observability.recordLog({
          level: 'error',
          service: 'worker',
          event: 'judge.error',
          message: 'Judge job failed',
          submissionId: job.submissionId,
          requestId: trace.requestId,
          traceId: trace.traceId,
          fields: {
            jobId: job.id,
            error: err instanceof Error ? err.message : String(err),
          },
        });
      }
      await this.judgeJobsRepository.failJob(
        job.id,
        job.submissionId,
        this.now(),
      );
      return { job, outcome: 'failed' };
    } finally {
      clearInterval(renewal);
      const ended = this.now();
      if (this.observability) {
        await this.observability.recordSpan({
          id: jobSpanId,
          traceId: trace.traceId,
          parentSpanId: trace.parentSpanId,
          name: 'judge.total',
          service: 'worker',
          submissionId: job.submissionId,
          requestId: trace.requestId,
          startedAt: new Date(job.createdAt).toISOString(),
          endedAt: ended.toISOString(),
          durationMs: Math.max(
            0,
            ended.getTime() - new Date(job.createdAt).getTime(),
          ),
          status: outcome === 'completed' ? 'ok' : 'error',
          attributes: { jobId: job.id, workerId: this.workerId, outcome },
        });
        await this.observability.maybeCheckSloAlert();
      }
    }
  }

  /**
   * Starts the polling loop. Safe to call when stopped.
   */
  start() {
    if (this.running) return;
    this.running = true;
    this.#scheduleNext(0);
  }

  /**
   * Stops the polling loop and waits for any currently executing job to finish.
   */
  async stop() {
    this.running = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.inFlight) {
      await this.inFlight;
    }
  }

  /** @param {number} delayMs */
  #scheduleNext(delayMs) {
    if (!this.running) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.inFlight = this.#tick();
    }, delayMs);
    this.timer.unref?.();
  }

  async #tick() {
    let processed = false;
    try {
      const result = await this.runOnce();
      processed = result !== null;
    } catch (err) {
      this.logger.error(
        { err, workerId: this.workerId },
        'Worker poll tick failed',
      );
    } finally {
      this.inFlight = null;
      if (this.running) {
        this.#scheduleNext(processed ? 0 : this.pollIntervalMs);
      }
    }
  }

  /**
   * Default evaluation pipeline: run lab tests in the Docker sandbox first (if configured);
   * only Accepted submissions proceed to syntax-aware hard rules and semantic LLM judge
   * (or `unsure` when MODEL_OFF=1 / no judge configured).
   * @param {JobSubmissionContext} ctx
   * @param {JobTrace} [trace]
   * @param {string | null} [parentSpanId]
   * @param {WorkerLogger} [log]
   * @returns {Promise<{ verdicts: VerdictInput[], call: CallRecord | null, accepted?: boolean }>}
   */
  async #evaluateDefault(
    ctx,
    trace = {
      traceId: randomTraceId(),
      parentSpanId: null,
      requestId: null,
    },
    parentSpanId = null,
    log = this.logger,
  ) {
    const obs = this.observability;
    const submissionId = ctx.submission.id;
    const baseSpan = {
      traceId: trace.traceId,
      parentSpanId,
      service: 'worker',
      submissionId,
      requestId: trace.requestId,
    };

    const tested = Boolean(this.sandboxRunner) && ctx.lab.tests.length > 0;
    if (tested) {
      const started = this.now();
      const accepted = await this.#runSandboxTests(ctx, trace, log);
      const ended = this.now();
      if (obs) {
        await obs.recordSpan({
          ...baseSpan,
          name: 'judge.sandbox',
          startedAt: started.toISOString(),
          endedAt: ended.toISOString(),
          durationMs: Math.max(0, ended.getTime() - started.getTime()),
          attributes: { tests: ctx.lab.tests.length, accepted },
        });
        await obs.recordLog({
          service: 'worker',
          event: 'judge.sandbox',
          message: accepted ? 'Sandbox tests passed' : 'Sandbox tests failed',
          submissionId,
          requestId: trace.requestId,
          traceId: trace.traceId,
          fields: { tests: ctx.lab.tests.length, accepted },
        });
      }
      if (!accepted) {
        return { verdicts: [], call: null, accepted: false };
      }
    }

    const hardStarted = this.now();
    /** @type {Map<string, { reason?:string, verdict: 'pass' | 'violation' | 'unsure', evidence: Array<{ line: number, text: string }> }>} */
    const decided = new Map();
    const semantic = [];
    let hardDecided = 0;

    for (const c of ctx.lab.constraints) {
      const hard = decideConstraint(ctx.submission.source, c);
      if (hard) {
        decided.set(c.id, { verdict: hard.verdict, evidence: hard.evidence });
        hardDecided += 1;
      } else {
        semantic.push({ id: c.id, text: c.text });
      }
    }
    const hardEnded = this.now();
    if (obs) {
      await obs.recordSpan({
        ...baseSpan,
        name: 'judge.hard-rules',
        startedAt: hardStarted.toISOString(),
        endedAt: hardEnded.toISOString(),
        durationMs: Math.max(0, hardEnded.getTime() - hardStarted.getTime()),
        attributes: {
          constraints: ctx.lab.constraints.length,
          hardDecided,
        },
      });
      await obs.recordLog({
        service: 'worker',
        event: 'judge.hard-rules',
        message: 'Hard rules evaluated',
        submissionId,
        requestId: trace.requestId,
        traceId: trace.traceId,
        fields: { constraints: ctx.lab.constraints.length, hardDecided },
      });
    }

    /** @type {CallRecord | null} */
    let call = null;
    // Guardrail #4: a lab that has spent its cap gets no more model calls.
    const capReason = await this.#costCapReason(ctx.lab.id);
    if (semantic.length > 0 && capReason) {
      for (const c of semantic) {
        decided.set(c.id, {
          verdict: 'unsure',
          evidence: [],
          reason: capReason,
        });
      }
      if (obs) {
        await obs.recordLog({
          level: 'warn',
          service: 'worker',
          event: 'model.skipped',
          message: 'Model call skipped: cost cap reached',
          submissionId,
          requestId: trace.requestId,
          traceId: trace.traceId,
          fields: { reason: capReason, labId: ctx.lab.id },
        });
      }
    } else if (semantic.length > 0 && this.judge) {
      const modelStarted = this.now();
      const res = await this.judge.judge({
        statement: ctx.lab.statement,
        constraints: semantic,
        source: ctx.submission.source,
        identity: {
          studentId: ctx.student.id,
          ...(ctx.student.email ? { email: ctx.student.email } : {}),
        },
      });
      const modelEnded = this.now();
      call = res.call;
      const modelFields = {
        model: call?.model ?? 'unknown',
        outcome: call?.outcome ?? 'none',
        inputTokens: call?.inputTokens ?? 0,
        outputTokens: call?.outputTokens ?? 0,
        costUsd: call?.costUsd ?? 0,
        latencyMs:
          call?.latencyMs ??
          Math.max(0, modelEnded.getTime() - modelStarted.getTime()),
        labId: ctx.lab.id,
      };
      if (obs) {
        await obs.recordSpan({
          ...baseSpan,
          name: 'model.call',
          startedAt: modelStarted.toISOString(),
          endedAt: modelEnded.toISOString(),
          durationMs: Math.max(
            0,
            modelEnded.getTime() - modelStarted.getTime(),
          ),
          status: modelFields.outcome === 'ok' ? 'ok' : 'error',
          attributes: modelFields,
        });
        await obs.recordLog({
          level: modelFields.outcome === 'ok' ? 'info' : 'warn',
          service: 'worker',
          event: 'model.call',
          message: `Model call finished with outcome ${modelFields.outcome}`,
          submissionId,
          requestId: trace.requestId,
          traceId: trace.traceId,
          fields: modelFields,
        });
      }
      for (const v of res.verdicts) {
        decided.set(v.constraintId, {
          verdict: v.verdict,
          evidence: v.evidence,
          reason:
            v.reason ??
            (v.decidedBy === 'model' && v.verdict === 'unsure'
              ? 'model returned unsure'
              : undefined),
        });
      }
    } else if (semantic.length > 0 && obs) {
      await obs.recordLog({
        level: 'warn',
        service: 'worker',
        event: 'model.skipped',
        message: 'Model call skipped: model unavailable',
        submissionId,
        requestId: trace.requestId,
        traceId: trace.traceId,
        fields: { labId: ctx.lab.id },
      });
    }

    const verdicts = ctx.lab.constraints.map((c) => {
      const d = decided.get(c.id) ?? {
        verdict: 'unsure',
        evidence: [],
        reason: this.judge ? 'judge returned no verdict' : 'model unavailable',
      };
      return /** @type {VerdictInput} */ ({
        constraintId: c.id,
        verdict: d.verdict,
        evidence: d.evidence,
        reason: d.reason,
        deduction: 0,
      });
    });

    // Without a sandbox run nothing is known about the tests, so nothing is claimed.
    return { verdicts, call, ...(tested ? { accepted: true } : {}) };
  }

  /**
   * @param {string} labId
   * @returns {Promise<string | null>} the unsure reason when the lab has reached its cost cap
   */
  async #costCapReason(labId) {
    if (this.costCapUsd == null || !this.judge) return null;
    const spent = await this.judgeJobsRepository.labLlmCostUsd(labId);
    if (spent < this.costCapUsd) return null;
    return `cost cap: lab spent ${spent.toFixed(4)} of ${this.costCapUsd} USD`;
  }

  /**
   * Runs every lab test case inside the sandbox. Stops on the first failure.
   * @param {JobSubmissionContext} ctx
   * @param {JobTrace} trace
   * @param {WorkerLogger} log
   * @returns {Promise<boolean>}
   */
  async #runSandboxTests(ctx, trace, log) {
    if (!this.sandboxRunner) return true;
    for (let i = 0; i < ctx.lab.tests.length; i += 1) {
      const tc = ctx.lab.tests[i];
      const res = await this.sandboxRunner({
        source: ctx.submission.source,
        input: tc.input,
      });
      const matched =
        res.outcome === 'ok' &&
        normalizeOutput(res.stdout) === normalizeOutput(tc.expectedOutput);
      const fields = {
        testIndex: i,
        outcome: res.outcome,
        matched,
        durationMs: res.durationMs,
      };
      log.info(
        {
          workerId: this.workerId,
          submissionId: ctx.submission.id,
          requestId: trace.requestId,
          traceId: trace.traceId,
          ...fields,
        },
        'Sandbox execution completed',
      );
      if (this.observability) {
        await this.observability.recordLog({
          service: 'worker',
          event: 'sandbox.test',
          message: `Sandbox execution ${res.outcome}`,
          submissionId: ctx.submission.id,
          requestId: trace.requestId,
          traceId: trace.traceId,
          fields,
        });
      }
      if (!matched) {
        return false;
      }
    }
    return true;
  }

  /**
   * @param {JudgeJob} job
   * @returns {JobTrace}
   */
  #traceFor(job) {
    const parsed = parseTraceparent(job.traceparent);
    return {
      traceId: parsed?.traceId ?? randomTraceId(),
      parentSpanId: parsed?.spanId ?? null,
      requestId: job.requestId ?? null,
    };
  }

  /**
   * @param {JobTrace} trace
   * @param {JudgeJob} job
   * @returns {WorkerLogger}
   */
  #childLogger(trace, job) {
    const maybeChild = /** @type {any} */ (this.logger).child;
    if (typeof maybeChild !== 'function') return this.logger;
    return maybeChild.call(this.logger, {
      service: 'worker',
      workerId: this.workerId,
      jobId: job.id,
      submissionId: job.submissionId,
      requestId: trace.requestId,
      traceId: trace.traceId,
    });
  }
}
