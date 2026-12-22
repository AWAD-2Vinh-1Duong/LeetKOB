import { z } from 'zod';
import { parseBody } from '../../../shared/validation.js';

const reason = z.string().trim().min(1).max(2000);

const createSchema = z.strictObject({ verdictId: z.string().min(1), reason });

const decisionSchema = z.strictObject({
  decision: z.enum(['accepted', 'rejected']),
  reason,
});

const correctionSchema = z.strictObject({
  mark: z.number().min(0).max(10).multipleOf(0.01),
  reason,
});

const statusSchema = z.object({
  status: z.enum(['pending', 'accepted', 'rejected']).optional(),
});

export class AppealsController {
  /** @param {{ appealService: import('../service/appeals.service.js').AppealService }} deps */
  constructor({ appealService }) {
    this.appealService = appealService;
  }

  /**
   * The state of the lab answers before the body is parsed.
   * @type {import('express').RequestHandler<{ id: string }>}
   */
  requireOpen = async (req, res, next) => {
    res.locals.submissionId = req.params.id;
    res.locals.record = await this.appealService.openForAppeal(
      res.locals.user,
      req.params.id,
    );
    next();
  };

  /** @type {import('express').RequestHandler} */
  create = async (req, res) => {
    const input = parseBody(createSchema, req.body);
    res
      .status(201)
      .json(await this.appealService.create(res.locals.record, input));
  };

  /** @type {import('express').RequestHandler<{ labId: string }>} */
  requireLabStaff = async (req, res, next) => {
    await this.appealService.assertLabStaff(res.locals.user, req.params.labId);
    next();
  };

  /** @type {import('express').RequestHandler<{ labId: string }>} */
  list = async (req, res) => {
    const { status } = parseBody(statusSchema, req.query);
    res.json(
      await this.appealService.listAppeals(
        req.params.labId,
        status,
        req.query.cursor,
      ),
    );
  };

  /** @type {import('express').RequestHandler<{ labId: string, appealId: string }>} */
  decide = async (req, res) => {
    const input = parseBody(decisionSchema, req.body);
    const item = await this.appealService.decide(
      res.locals.user,
      req.params.labId,
      req.params.appealId,
      input,
    );
    res.locals.submissionId = item.submissionId;
    res.json(item);
  };

  /** @type {import('express').RequestHandler<{ labId: string }>} */
  results = async (req, res) => {
    res.json(
      await this.appealService.listResults(req.params.labId, req.query.cursor),
    );
  };

  /** @type {import('express').RequestHandler<{ labId: string, submissionId: string }>} */
  correct = async (req, res) => {
    const input = parseBody(correctionSchema, req.body);
    res.locals.submissionId = req.params.submissionId;
    const { item, replayed } = await this.appealService.correct(
      res.locals.user,
      req.params.labId,
      req.params.submissionId,
      { ...input, idempotencyKey: res.locals.idempotencyKey },
    );
    if (replayed) res.set('Idempotent-Replayed', 'true');
    res.json(item);
  };
}
