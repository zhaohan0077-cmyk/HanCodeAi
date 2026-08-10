import express from 'express';
import path from 'node:path';
import { createAuth } from './http/auth.js';
import { errorHandler } from './http/errors.js';
import { registerAuthRoutes } from './http/routes/auth.js';
import { registerStudentRoutes } from './http/routes/students.js';
import { registerJobRoutes } from './http/routes/jobs.js';
import { registerSettingsRoutes } from './http/routes/settings.js';

export function createApp({ rootDir, config, stores, jobs }) {
  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Content-Security-Policy', "default-src 'self'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    next();
  });
  app.use(express.json({ limit: '256kb' }));
  const auth = createAuth(config.sessionSecret);
  app.use(auth.optional);
  app.get('/healthz', (req, res) => res.json({ status: 'ok', service: 'hancodeai' }));
  const publicDir = path.join(rootDir, 'public');
  app.use(express.static(publicDir, { index: false, dotfiles: 'deny', fallthrough: true, maxAge: 0 }));
  app.get('/', (req, res) => res.sendFile(path.join(publicDir, 'index.html')));
  registerAuthRoutes(app, { config, auth, settings: stores.settings });
  registerSettingsRoutes(app, { auth, settings: stores.settings });
  registerStudentRoutes(app, { auth, settings: stores.settings, quotas: stores.quotas });
  if (jobs) registerJobRoutes(app, { auth, engine: jobs });
  app.use((req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Not found' } }));
  app.use(errorHandler);
  return app;
}
