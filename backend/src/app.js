import express from 'express';
import { loadVersion } from './config.js';
import { createContainer } from './container.js';
import { createAuthRouter } from './modules/auth/controller/auth.routes.js';
import { createLabsRouter } from './modules/labs/controller/labs.routes.js';
import { createSubmissionsRouter } from './modules/submissions/controller/submissions.routes.js';
import { createAppealsRouter } from './modules/appeals/controller/appeals.routes.js';
import { createObservabilityRouter } from './modules/observability/controller/observability.routes.js';
import { createRequestContext } from './middlewares/request-context.middleware.js';
import { createRequestLogging } from './middlewares/request-logging.middleware.js';
import { createErrorHandler } from './middlewares/error-handler.middleware.js';

/**
 * Builds the Express app. It only wires HTTP: request context, the routers, the error
 * handler. Objects come from the container; routes live in each feature's `*.routes.js`.
 * @param {Parameters<typeof createContainer>[0] & { versionInfo?: ReturnType<typeof loadVersion> }} deps
 */
export function createApp(deps) {
  const { logger, requireAuth, controllers, observability } =
    createContainer(deps);

  const app = express();
  app.disable('x-powered-by');
  app.locals.observability = observability;
  app.use(createRequestContext({ logger, now: deps.now }));
  app.use(createRequestLogging({ observability, now: deps.now }));

  const versionInfo = deps.versionInfo ?? loadVersion({});
  app.get('/version', (_req, res) => {
    res.json({
      commit: versionInfo.commit,
      version: versionInfo.version,
      tag: versionInfo.tag,
    });
  });

  if (controllers.auth) {
    app.use('/auth', createAuthRouter({ controller: controllers.auth }));
  }
  app.use(
    '/labs',
    createLabsRouter({ controller: controllers.labs, requireAuth }),
  );
  app.use(
    createSubmissionsRouter({
      controller: controllers.submissions,
      requireAuth,
    }),
  );
  app.use(
    createAppealsRouter({ controller: controllers.appeals, requireAuth }),
  );
  app.use(
    '/observability',
    createObservabilityRouter({
      controller: controllers.observability,
      requireAuth,
    }),
  );

  app.use(createErrorHandler({ logger }));
  return app;
}
