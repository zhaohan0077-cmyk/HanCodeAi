import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../server/app.js';
import { SettingsStore } from '../server/stores/settings-store.js';
import { QuotaStore } from '../server/stores/quota-store.js';

async function fixture() {
  const rootDir = await fs.mkdtemp(path.join(os.tmpdir(), 'hancodeai-api-'));
  const settings = new SettingsStore(rootDir);
  const quotas = new QuotaStore(rootDir);
  await settings.initializeAdmin('admin', 'admin-password');
  const app = createApp({ rootDir, config: { sessionSecret: 'x'.repeat(64) }, stores: { settings, quotas }, jobs: null });
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  return { settings, quotas, server, base: `http://127.0.0.1:${server.address().port}` };
}

async function json(base, pathname, options = {}) {
  const response = await fetch(`${base}${pathname}`, { ...options, headers: { 'content-type': 'application/json', ...(options.headers || {}) } });
  return { status: response.status, headers: response.headers, body: await response.json() };
}

test('health is public and login returns a local bearer credential', async t => {
  const f = await fixture(); t.after(() => f.server.close());
  assert.equal((await json(f.base, '/healthz')).status, 200);
  assert.equal((await json(f.base, '/api/v1/me')).status, 401);
  const login = await json(f.base, '/api/v1/auth/login', { method: 'POST', body: JSON.stringify({ username: 'admin', password: 'admin-password' }) });
  assert.equal(login.status, 200);
  assert.equal(login.body.user.role, 'admin');
  assert.equal(typeof login.body.token, 'string');
});

test('administrator creates local students and students cannot manage accounts', async t => {
  const f = await fixture(); t.after(() => f.server.close());
  const adminLogin = await json(f.base, '/api/v1/auth/login', { method: 'POST', body: JSON.stringify({ username: 'admin', password: 'admin-password' }) });
  const adminHeaders = { authorization: `Bearer ${adminLogin.body.token}` };
  const created = await json(f.base, '/api/v1/students', { method: 'POST', headers: adminHeaders, body: JSON.stringify({ username: 's1', password: 'student-password', daily: 2, weekly: 5 }) });
  assert.equal(created.status, 201);
  assert.equal(created.body.quota.daily.limit, 2);
  const studentLogin = await json(f.base, '/api/v1/auth/login', { method: 'POST', body: JSON.stringify({ username: 's1', password: 'student-password' }) });
  const denied = await json(f.base, '/api/v1/students', { headers: { authorization: `Bearer ${studentLogin.body.token}` } });
  assert.equal(denied.status, 403);
});
