import { z } from 'zod';
import { parseBody } from '../../../shared/validation.js';

const MAX_SOURCE_BYTES = 65_536;
const PING_MS = 15_000;
const STREAM_MS = 30 * 60_000;

const bodySchema = z.strictObject({
  language: z.literal('cpp'),
  source: z
    .string()
    .min(1)
    .refine((s) => Buffer.byteLength(s, 'utf8') <= MAX_SOURCE_BYTES, {
      message: `Must be at most ${MAX_SOURCE_BYTES} bytes in UTF-8`,
    }),
});

/**
 * What GET /submissions/{id} and its event stream send. Undefined fields are dropped by JSON.
 * @param {Awaited<ReturnType<import('../service/submissions.service.js').SubmissionService['getVisible']>>} submission
 */
function submissionView(submission) {
  const { id, labId, studentId, language, status, createdAt } = submission;
  return {
    id,
    labId,
    studentId,
    language,
    status,
    createdAt,
    accepted: submission.accepted ?? undefined,
    deduction: submission.deduction,
    result: submission.result,
  };
}

export class SubmissionsController {
  /** @param {{ submissionService: import('../service/submissions.service.js').SubmissionService }} deps */
  constructor({ submissionService }) {
    this.submissionService = submissionService;
  }

  /** @type {import('express').RequestHandler<{ labId: string }>} */
  create = async (req, res) => {
    const user = res.locals.user;

    const idempotencyKey = res.locals.idempotencyKey;

    const body = parseBody(bodySchema, req.body);
    const meta = /** @type {any} */ (req);

    const { submission, replayed } = await this.submissionService.submit({
      studentId: user.id,
      labId: req.params.labId,
      idempotencyKey,
      ...body,
      requestId: meta.id ?? null,
      traceparent: meta.traceparent ?? null,
      traceId: meta.traceId ?? null,
      parentSpanId: meta.spanId ?? null,
    });

    const { id, labId, studentId, language, status, createdAt } = submission;
    res.locals.submissionId = id;
    res.status(202).location(`/submissions/${id}`);
    if (replayed) res.set('Idempotent-Replayed', 'true');
    res.json({ id, labId, studentId, language, status, createdAt });
  };

  /** @type {import('express').RequestHandler<{ id: string }>} */
  get = async (req, res) => {
    const { user } = res.locals;
    res.json(
      submissionView(
        await this.submissionService.getVisible(user, req.params.id),
      ),
    );
  };

  /** @type {import('express').RequestHandler<{ labId: string }>} */
  listMine = async (req, res) => {
    const { items, nextCursor } = await this.submissionService.listMine(
      res.locals.user.id,
      req.params.labId,
      req.query.cursor,
    );
    res.json({
      items: items.map(({ id, status, createdAt }) => ({
        id,
        status,
        createdAt,
      })),
      nextCursor,
    });
  };

  /**
   * Server-sent events (labs-and-submission-status.md section 4). Every wake-up reads the
   * submission again through the same access rules and sends it only when it differs.
   * @type {import('express').RequestHandler<{ id: string }>}
   */
  events = async (req, res) => {
    const { user } = res.locals;
    const read = () => this.submissionService.getVisible(user, req.params.id);
    const submission = await read();

    let last = '';
    let reading = false;
    let again = false;
    const push = async () => {
      again = true;
      if (reading) return;
      reading = true;
      try {
        while (again && !res.writableEnded && !res.destroyed) {
          again = false;
          const data = JSON.stringify(submissionView(await read()));
          if (data === last) continue;
          last = data;
          res.write(`event: submission\ndata: ${data}\n\n`);
        }
      } catch {
        // The client opens the stream again and gets the real error as a problem response.
        res.end();
      } finally {
        reading = false;
      }
    };

    const stop = await this.submissionService.watch(submission, push);
    if (res.destroyed) return stop();
    // Reading on each ping also covers a notification lost with a database connection.
    const ping = setInterval(() => {
      res.write(': ping\n\n');
      void push();
    }, PING_MS);
    const limit = setTimeout(() => res.end(), STREAM_MS);
    res.on('close', () => {
      clearInterval(ping);
      clearTimeout(limit);
      stop();
    });
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no',
    });
    await push();
  };
}
