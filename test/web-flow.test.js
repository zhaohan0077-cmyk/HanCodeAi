import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../server/app.js';
import { SettingsStore } from '../server/stores/settings-store.js';
import { QuotaStore } from '../server/stores/quota-store.js';
import { JobEngine } from '../server/jobs/job-engine.js';

test('administrator setup and student browser workflow complete without exposing secrets', async t => {
  const rootDir = await fs.mkdtemp(path.join(os.tmpdir(), 'hancodeai-web-flow-'));
  const settings = new SettingsStore(rootDir); const quotas = new QuotaStore(rootDir);
  await settings.initializeAdmin('admin', 'admin-password');
  const runners = { 'luogu-record-fix': async ({ runDir }) => { await fs.writeFile(path.join(runDir, 'fixed.cpp'), 'int main(){}'); return { summary: '已生成', artifacts: ['fixed.cpp'] }; } };
  const jobs = new JobEngine({ rootDir, quotaStore: quotas, settingsStore: settings, runners });
  const app = createApp({ rootDir, config: { sessionSecret: 'w'.repeat(64) }, stores: { settings, quotas }, jobs });
  const server = app.listen(0, '127.0.0.1'); t.after(() => server.close()); await new Promise(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (route, options = {}) => { const response = await fetch(`${base}${route}`, { ...options, headers: { 'content-type': 'application/json', ...(options.headers || {}) } }); const body = response.headers.get('content-type')?.includes('json') ? await response.json() : await response.text(); return { response, body }; };
  const login = async (username, password) => ({ authorization: `Bearer ${(await call('/api/v1/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) })).body.token}` });

  const admin = await login('admin', 'admin-password');
  assert.equal((await call('/api/v1/workflows', { headers: admin })).body.workflows[0].ready, false);
  const globalSettings = {
    aiBaseUrl: 'https://ai.invalid/v1', aiApiKey: ['qa', 'api', 'secret'].join('-'), recordFixModel: 'fix-model', plagiarismModel: 'review-model',
    luoguClientId: 'admin-client', luoguUid: '999',
  };
  const saved = await call('/api/v1/settings', { method: 'PATCH', headers: admin, body: JSON.stringify(globalSettings) });
  assert.equal(saved.body.settings.ai.apiKeySaved, true);
  assert.doesNotMatch(JSON.stringify(saved.body), /qa-api-secret|admin-client/);
  await call('/api/v1/students', { method: 'POST', headers: admin, body: JSON.stringify({ username: 's1', password: 'student-password', daily: 1, weekly: 2 }) });

  const student = await login('s1', 'student-password');
  assert.equal((await call('/api/v1/workflows', { headers: student })).body.workflows[0].ready, false);
  await call('/api/v1/me/credentials', { method: 'PATCH', headers: student, body: JSON.stringify({ luoguClientId: 'student-client', luoguUid: '101' }) });
  assert.equal((await call('/api/v1/workflows', { headers: student })).body.workflows[0].ready, true);
  const submitted = await call('/api/v1/jobs', { method: 'POST', headers: student, body: JSON.stringify({ workflow: 'luogu-record-fix', target: '12345678' }) });
  assert.equal(submitted.response.status, 202); await jobs.waitForIdle();
  const detail = await call(`/api/v1/jobs/${submitted.body.job.id}`, { headers: student });
  assert.equal(detail.body.job.status, 'succeeded');
  const artifact = await fetch(`${base}/api/v1/jobs/${submitted.body.job.id}/artifacts/fixed.cpp`, { headers: student });
  assert.equal(await artifact.text(), 'int main(){}');
  assert.equal((await call('/api/v1/students/s1/quota', { headers: student })).body.quota.daily.used, 1);
});
