import express from 'express';
import { sessionBoundary } from '../../src/security/sessions.js';
import { requestContext } from '../../src/middleware/request-context.js';
import { errorHandler } from '../../src/middleware/error-handler.js';
import { authRouter } from '../../src/modules/auth/auth.routes.js';

// Test-only mutation sink, never mounted by the product. No functional SQL writes.
export function sessionProbe(config, store) {
  const app = express(); let effects = 0;
  if (config.trustProxy) app.set('trust proxy', config.trustProxy);
  app.use(requestContext);
  app.use(sessionBoundary({ config, store }));
  app.use(express.json());
  app.use('/api/v1/auth', authRouter);
  for (const method of ['post', 'put', 'patch', 'delete']) {
    app[method]('/probe', (_req, res) => { effects++; res.sendStatus(204); });
  }
  app.use(errorHandler);
  return { app, effects: () => effects };
}
