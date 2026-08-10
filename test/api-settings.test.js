import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../server/app.js';
import { SettingsStore } from '../server/stores/settings-store.js';
import { QuotaStore } from '../server/stores/quota-store.js';

async function fixture() {
  const rootDir = await fs.mkdtemp(path.join(os.tmpdir(), 'hancodeai-settings-api-'));
  const settings = new SettingsStore(rootDir); const quotas = new QuotaStore(rootDir);
  await settings.initializeAdmin('admin', 'admin-password');
  const app = createApp({ rootDir, config: { sessionSecret: 'x'.repeat(64) }, stores: { settings, quotas }, jobs: null });
  const server = app.listen(0, '127.0.0.1'); await new Promise(resolve => server.once('listening', resolve));
  return { settings, server, base: `http://127.0.0.1:${server.address().port}` };
}
async function request(base, pathname, options = {}) {
  const response = await fetch(`${base}${pathname}`, { ...options, headers: { 'content-type': 'application/json', ...(options.headers || {}) } });
  return { status: response.status, body: await response.json() };
}
async function login(base, username, password) {
  const result = await request(base, '/api/v1/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) });
  return { authorization: `Bearer ${result.body.token}` };
}

test('browser settings routes mask secrets and enforce administrator ownership', async t => {
  const f = await fixture(); t.after(() => f.server.close());
  const adminHeaders = await login(f.base, 'admin', 'admin-password');
  assert.equal((await request(f.base, '/api/v1/settings')).status, 401);
  const saved = await request(f.base, '/api/v1/settings', {
    method: 'PATCH', headers: adminHeaders,
    body: JSON.stringify({ aiBaseUrl: 'https://ai.invalid/v1', aiApiKey: 'private-key', recordFixModel: 'fix-model' }),
  });
  assert.equal(saved.status, 200);
  assert.equal(saved.body.settings.ai.apiKeySaved, true);
  assert.doesNotMatch(JSON.stringify(saved.body), /private-key/);

  await request(f.base, '/api/v1/students', {
    method: 'POST', headers: adminHeaders,
    body: JSON.stringify({ username: 's1', password: 'student-password', daily: 2, weekly: 4 }),
  });
  const studentHeaders = await login(f.base, 's1', 'student-password');
  assert.equal((await request(f.base, '/api/v1/settings', { headers: studentHeaders })).status, 200);
  assert.equal((await request(f.base, '/api/v1/settings', { method: 'PATCH', headers: studentHeaders, body: '{}' })).status, 403);
  const personal = await request(f.base, '/api/v1/me/credentials', {
    method: 'PATCH', headers: studentHeaders,
    body: JSON.stringify({ ['vjudge' + 'JsessionId']: ['student', 'private', 'cookie'].join('-') }),
  });
  assert.equal(personal.status, 200);
  assert.equal(personal.body.settings.credentials.vjudgeSaved, true);
  assert.doesNotMatch(JSON.stringify(personal.body), /student-private-cookie/);
});

test('password route requires the current password', async t => {
  const f = await fixture(); t.after(() => f.server.close());
  const headers = await login(f.base, 'admin', 'admin-password');
  assert.equal((await request(f.base, '/api/v1/me/password', {
    method: 'PATCH', headers, body: JSON.stringify({ currentPassword: 'wrong', newPassword: 'new-admin-password' }),
  })).status, 400);
  assert.equal((await request(f.base, '/api/v1/me/password', {
    method: 'PATCH', headers, body: JSON.stringify({ currentPassword: 'admin-password', newPassword: 'new-admin-password' }),
  })).status, 200);
  assert.equal((await request(f.base, '/api/v1/auth/login', { method: 'POST', body: JSON.stringify({ username: 'admin', password: 'new-admin-password' }) })).status, 200);
});
