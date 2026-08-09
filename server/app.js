import express from 'express';
import { createAuth } from './http/auth.js';
import { errorHandler } from './http/errors.js';
import { registerAuthRoutes } from './http/routes/auth.js';
import { registerStudentRoutes } from './http/routes/students.js';
import { registerJobRoutes } from './http/routes/jobs.js';

export function createApp({ rootDir, config, stores, jobs }) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '256kb' }));
  const auth = createAuth(config.sessionSecret);
  app.use(auth.optional);
  app.get('/healthz', (req, res) => res.json({ status: 'ok', service: 'hancodeai' }));
  registerAuthRoutes(app, { config, auth, settings: stores.settings });
  registerStudentRoutes(app, { auth, settings: stores.settings, quotas: stores.quotas });
  if (jobs) registerJobRoutes(app, { auth, engine: jobs });
  app.use((req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Not found' } }));
  app.use(errorHandler);
  return app;
}
