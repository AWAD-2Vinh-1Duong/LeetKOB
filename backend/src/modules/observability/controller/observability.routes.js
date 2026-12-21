import express from 'express';
import { requireRole } from '../../../middlewares/index.js';

/**
 * Mounted at `/observability`. Every endpoint is read-only and open to observers and admins.
 * @param {{
 *   controller: import('./observability.controller.js').ObservabilityController,
 *   requireAuth: import('express').RequestHandler,
 * }} deps
 */
export function createObservabilityRouter({ controller, requireAuth }) {
  const router = express.Router();
  router.use(
    requireAuth,
    requireRole({
      roles: ['observer', 'admin'],
      slug: 'observer-only',
      detail: (role) => `Role "${role}" cannot read observability.`,
    }),
  );
  router.get('/logs', controller.logs);
  router.get('/submissions/:submissionId/trace', controller.trace);
  router.get('/overview', controller.overview);
  return router;
}
