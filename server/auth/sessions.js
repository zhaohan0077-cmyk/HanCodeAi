import crypto from 'node:crypto';

export function createSessionToken(user, secret, now = Date.now(), maxAgeSeconds = 7 * 24 * 60 * 60) {
  requireSecret(secret);
  const payload = Buffer.from(JSON.stringify({
    username: user.username,
    role: user.role,
    exp: Math.floor(now / 1000) + maxAgeSeconds,
    nonce: crypto.randomBytes(12).toString('base64url'),
  })).toString('base64url');
  return `${payload}.${sign(payload, secret)}`;
}

export function verifySessionToken(token, secret, now = Date.now()) {
  try {
    requireSecret(secret);
    const [payload, signature, extra] = String(token || '').split('.');
    if (!payload || !signature || extra) return null;
    const expected = sign(payload, secret);
    const left = Buffer.from(signature);
    const right = Buffer.from(expected);
    if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) return null;
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!parsed.username || !['admin', 'student'].includes(parsed.role)) return null;
    if (!Number.isFinite(parsed.exp) || parsed.exp < Math.floor(now / 1000)) return null;
    return { username: parsed.username, role: parsed.role };
  } catch {
    return null;
  }
}

function sign(payload, secret) {
  return crypto.createHmac('sha256', secret).update(payload).digest('base64url');
}

function requireSecret(secret) {
  if (typeof secret !== 'string' || secret.length < 32) throw new Error('Session secret must contain at least 32 characters');
}
