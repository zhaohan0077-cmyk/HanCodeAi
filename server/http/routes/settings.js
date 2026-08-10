export function registerSettingsRoutes(app, { auth, settings }) {
  app.get('/api/v1/settings', auth.requireLogin, async (req, res, next) => {
    try { res.json({ settings: await settings.getSettingsForUser(req.user) }); } catch (error) { next(error); }
  });
  app.patch('/api/v1/settings', auth.requireAdmin, async (req, res, next) => {
    try { res.json({ settings: await settings.updateRuntimeSettings(req.user, req.body) }); } catch (error) { next(error); }
  });
  app.patch('/api/v1/me/credentials', auth.requireLogin, async (req, res, next) => {
    try { res.json({ settings: await settings.updateOwnCredentials(req.user, req.body) }); } catch (error) { next(error); }
  });
  app.patch('/api/v1/me/password', auth.requireLogin, async (req, res, next) => {
    try {
      await settings.changePassword(req.user, req.body?.currentPassword, req.body?.newPassword);
      res.json({ ok: true });
    } catch (error) { next(error); }
  });
}
