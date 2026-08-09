import { verifySessionToken } from '../auth/sessions.js';
import { apiError } from './errors.js';

export function createAuth(sessionSecret) {
  function optional(req, res, next) {
    const token = bearer(req.headers.authorization) || cookie(req.headers.cookie, 'hancodeai_session');
    req.user = token ? verifySessionToken(token, sessionSecret) : null;
    next();
  }
  function requireLogin(req, res, next) {
    if (!req.user) return next(apiError('AUTH_REQUIRED', 'Authentication required', 401));
    next();
  }
  function requireAdmin(req, res, next) {
    if (!req.user) return next(apiError('AUTH_REQUIRED', 'Authentication required', 401));
    if (req.user.role !== 'admin') return next(apiError('ADMIN_REQUIRED', 'Administrator access required', 403));
    next();
  }
  return { optional, requireLogin, requireAdmin };
}

function bearer(value) {
  const match = /^Bearer\s+(.+)$/i.exec(String(value || ''));
  return match?.[1]?.trim() || '';
}

function cookie(header, name) {
  for (const part of String(header || '').split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return '';
}
