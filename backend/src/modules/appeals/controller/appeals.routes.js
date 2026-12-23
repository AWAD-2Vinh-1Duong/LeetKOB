import express from 'express';
import {
  jsonBody,
  requireIdempotencyKey,
  requireRole,
} from '../../../middlewares/index.js';

/**
 * Mounted at `/`: the paths start under `/submissions` (student) and `/labs` (staff).
 * @param {{
 *   controller: import('./appeals.controller.js').AppealsController,
 *   requireAuth: import('express').RequestHandler,
 * }} deps
 */
export function createAppealsRouter({ controller, requireAuth }) {
  const router = express.Router();
  const body = jsonBody({ limit: '16kb' });
  router.post(
    '/submissions/:id/appeals',
    requireAuth,
    requireRole({
      roles: ['student'],
      slug: 'student-only',
      detail: (role) => `Role "${role}" cannot appeal.`,
    }),
    controller.requireOpen,
    body,
    controller.create,
  );
  router.get(
    '/labs/:labId/appeals',
    requireAuth,
    controller.requireLabStaff,
    controller.list,
  );
  router.post(
    '/labs/:labId/appeals/:appealId/decision',
    requireAuth,
    controller.requireLabStaff,
    body,
    controller.decide,
  );
  router.get(
    '/labs/:labId/results',
    requireAuth,
    controller.requireLabStaff,
    controller.results,
  );
  router.post(
    '/labs/:labId/results/:submissionId/corrections',
    requireAuth,
    controller.requireLabStaff,
    body,
    requireIdempotencyKey,
    controller.correct,
  );
  return router;
}
