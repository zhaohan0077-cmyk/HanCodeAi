import fs from 'node:fs/promises';
import path from 'node:path';
import { listWorkflowsForRole } from '../../jobs/workflow-definitions.js';

export function registerJobRoutes(app, { auth, engine }) {
  app.get('/api/v1/workflows', auth.requireLogin, async (req, res, next) => {
    try { res.json({ workflows: engine.listWorkflows ? await engine.listWorkflows(req.user) : listWorkflowsForRole(req.user.role) }); }
    catch (error) { next(error); }
  });
  app.post('/api/v1/jobs', auth.requireLogin, async (req, res, next) => {
    try { res.status(202).json({ job: await engine.submit({ user: req.user, workflow: req.body?.workflow, target: req.body?.target, options: req.body?.options }) }); }
    catch (error) { next(error); }
  });
  app.get('/api/v1/jobs', auth.requireLogin, (req, res) => res.json({ jobs: engine.list(req.user) }));
  app.get('/api/v1/jobs/:id', auth.requireLogin, (req, res) => {
    const job = engine.get(req.params.id, req.user);
    if (!job) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Not found' } });
    res.json({ job });
  });
  app.get('/api/v1/jobs/:id/logs', auth.requireLogin, (req, res) => {
    const job = engine.get(req.params.id, req.user);
    if (!job) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Not found' } });
    res.json({ logs: job.logs });
  });
  app.get('/api/v1/jobs/:id/artifacts', auth.requireLogin, (req, res) => {
    const job = engine.get(req.params.id, req.user);
    if (!job) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Not found' } });
    res.json({ artifacts: job.artifacts });
  });
  app.get('/api/v1/jobs/:id/artifacts/:filename', auth.requireLogin, async (req, res, next) => {
    try {
      const job = engine.get(req.params.id, req.user);
      if (!job || !job.artifacts.includes(req.params.filename)) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Not found' } });
      const file = path.join(engine.runsDir, job.id, req.params.filename);
      await fs.access(file); res.download(file, req.params.filename);
    } catch (error) { next(error); }
  });
  app.delete('/api/v1/jobs/:id', auth.requireLogin, async (req, res, next) => {
    try { if (!await engine.delete(req.params.id, req.user)) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Not found' } }); res.json({ ok: true }); }
    catch (error) { next(error); }
  });
}
