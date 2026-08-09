export function registerStudentRoutes(app, { auth, settings, quotas }) {
  app.get('/api/v1/students', auth.requireAdmin, async (req, res, next) => {
    try {
      const students = await settings.listStudents(req.user);
      const quotaList = await quotas.list();
      const byName = new Map(quotaList.map(item => [item.username, item]));
      res.json({ students: students.map(user => ({ ...user, quota: byName.get(user.username.toLowerCase()) || null })) });
    } catch (error) { next(error); }
  });
  app.post('/api/v1/students', auth.requireAdmin, async (req, res, next) => {
    try {
      const user = await settings.createStudent(req.user, req.body);
      try {
        const quota = await quotas.createStudent(user.username, { daily: req.body?.daily, weekly: req.body?.weekly });
        res.status(201).json({ user, quota });
      } catch (error) {
        await settings.deleteStudent(req.user, user.username).catch(() => {});
        throw error;
      }
    } catch (error) { next(error); }
  });
  app.patch('/api/v1/students/:username', auth.requireAdmin, async (req, res, next) => {
    try { res.json({ user: await settings.updateStudent(req.user, req.params.username, req.body) }); }
    catch (error) { next(error); }
  });
  app.delete('/api/v1/students/:username', auth.requireAdmin, async (req, res, next) => {
    try {
      await quotas.deleteStudent(req.params.username);
      res.json({ user: await settings.deleteStudent(req.user, req.params.username) });
    } catch (error) { next(error); }
  });
  app.get('/api/v1/students/:username/quota', auth.requireLogin, async (req, res, next) => {
    try {
      const requested = req.params.username.toLowerCase();
      if (req.user.role !== 'admin' && req.user.username.toLowerCase() !== requested) return res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Not found' } });
      res.json({ quota: await quotas.get(requested) });
    } catch (error) { next(error); }
  });
  app.patch('/api/v1/students/:username/quota', auth.requireAdmin, async (req, res, next) => {
    try {
      let quota = await quotas.updateLimits(req.params.username, { daily: req.body?.daily, weekly: req.body?.weekly });
      if (req.body?.temporary) quota = await quotas.grantTemporary(req.params.username, req.body.temporary);
      res.json({ quota });
    } catch (error) { next(error); }
  });
}
