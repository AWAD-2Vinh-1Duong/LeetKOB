import { requireIdempotencyKey } from '../../../middlewares/index.js';
import express from 'express';

/**
 * Mounted at `/labs`.
 * @param {{
 *   controller: import('./labs.controller.js').LabsController,
 *   requireAuth: import('express').RequestHandler,
 * }} deps
 */
export function createLabsRouter({ controller, requireAuth }) {
  const router = express.Router();
  router.post(
    '/',
    requireAuth,
    express.json({ limit: '256kb', strict: false }),
    controller.create,
  );
  router.get('/:labId', requireAuth, controller.get);
  router.get('/:labId/review-queue', requireAuth, controller.reviewQueue);
  router.put(
    '/:labId/review-queue/:verdictId',
    requireAuth,
    express.json({ limit: '16kb', strict: false }),
    controller.decide,
  );
  router.get(
    '/:labId/review-queue/:verdictId/history',
    requireAuth,
    controller.decisionHistory,
  );
  router.post(
    '/:labId/publish',
    requireAuth,
    controller.requirePublishAccess,
    requireIdempotencyKey,
    controller.publish,
  );
  return router;
}
