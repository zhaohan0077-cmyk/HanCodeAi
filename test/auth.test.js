import test from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, verifyPassword } from '../server/auth/passwords.js';
import { createSessionToken, verifySessionToken } from '../server/auth/sessions.js';

test('password hashes do not contain plaintext and verify correctly', () => {
  const encoded = hashPassword('correct horse battery staple');
  assert.equal(encoded.includes('correct horse'), false);
  assert.equal(verifyPassword('correct horse battery staple', encoded), true);
  assert.equal(verifyPassword('wrong password', encoded), false);
});

test('signed sessions expire and reject tampering', () => {
  const secret = 's'.repeat(64);
  const now = Date.parse('2026-08-10T00:00:00Z');
  const token = createSessionToken({ username: 'admin', role: 'admin' }, secret, now, 60);
  assert.deepEqual(verifySessionToken(token, secret, now + 59_000), { username: 'admin', role: 'admin' });
  assert.equal(verifySessionToken(`${token}x`, secret, now + 1_000), null);
  assert.equal(verifySessionToken(token, secret, now + 61_000), null);
});
