import { z } from 'zod';
import { parseBody } from '../../../shared/validation.js';

const logsQuerySchema = z.object({
  submissionId: z.string().min(1).max(64).optional(),
  requestId: z.string().min(1).max(255).optional(),
  traceId: z
    .string()
    .regex(/^[0-9a-f]{32}$/)
    .optional(),
  level: z.enum(['debug', 'info', 'warn', 'error']).optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

export class ObservabilityController {
  /**
   * @param {{ observabilityService: import('../service/observability.service.js').ObservabilityService }} deps
   */
  constructor({ observabilityService }) {
    this.observabilityService = observabilityService;
  }

  /** @type {import('express').RequestHandler} */
  logs = async (req, res) => {
    const query = parseBody(logsQuerySchema, req.query);
    const items = await this.observabilityService.getLogs(query);
    res.json({ items });
  };

  /** @type {import('express').RequestHandler<{ submissionId: string }>} */
  trace = async (req, res) => {
    res.json(await this.observabilityService.getTrace(req.params.submissionId));
  };

  /** @type {import('express').RequestHandler} */
  overview = async (_req, res) => {
    res.json(await this.observabilityService.getOverview());
  };
}
