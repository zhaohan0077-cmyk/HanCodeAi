import { createSessionToken } from '../../auth/sessions.js';
import { apiError } from '../errors.js';

export function registerAuthRoutes(app, { config, auth, settings }) {
  app.post('/api/v1/auth/login', async (req, res, next) => {
    try {
      const user = await settings.authenticate(req.body?.username, req.body?.password);
      if (!user) throw apiError('LOGIN_FAILED', 'Invalid username or password', 401);
      const token = createSessionToken(user, config.sessionSecret);
      res.setHeader('set-cookie', `hancodeai_session=${encodeURIComponent(token)}; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800`);
      res.json({ user, token });
    } catch (error) { next(error); }
  });
  app.post('/api/v1/auth/logout', auth.requireLogin, (req, res) => {
    res.setHeader('set-cookie', 'hancodeai_session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0');
    res.json({ ok: true });
  });
  app.get('/api/v1/me', auth.requireLogin, (req, res) => res.json({ user: req.user }));
}
