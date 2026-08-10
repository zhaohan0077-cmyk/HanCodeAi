import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { listWorkflowsForRole } from '../server/jobs/workflow-definitions.js';
import { JobEngine } from '../server/jobs/job-engine.js';
import { QuotaStore } from '../server/stores/quota-store.js';

test('students see only the three record-fix workflows', () => {
  assert.deepEqual(listWorkflowsForRole('student').map(item => item.id), [
    'luogu-record-fix', 'vjudge-record-fix', 'atcoder-record-fix',
  ]);
  assert.equal(listWorkflowsForRole('admin').length, 5);
});

test('student jobs reserve quota and remain private', async () => {
  const rootDir = await fs.mkdtemp(path.join(os.tmpdir(), 'hancodeai-jobs-'));
  const quotas = new QuotaStore(rootDir);
  await quotas.createStudent('s1', { daily: 1, weekly: 1 });
  const engine = new JobEngine({ rootDir, quotaStore: quotas, runners: {
    'luogu-record-fix': async ({ runDir }) => {
      await fs.writeFile(path.join(runDir, 'result.cpp'), 'int main(){}');
      return { titleSuffix: 's1', artifacts: ['result.cpp'], summary: 'ok' };
    },
  } });
  const job = await engine.submit({ user: { username: 's1', role: 'student' }, workflow: 'luogu-record-fix', target: '12345678', options: {} });
  await engine.waitForIdle();
  assert.equal(engine.get(job.id, { username: 's1', role: 'student' }).status, 'succeeded');
  assert.equal(engine.get(job.id, { username: 's2', role: 'student' }), null);
  assert.equal((await quotas.get('s1')).daily.used, 1);
});

test('job submission rejects missing browser configuration before reserving quota', async () => {
  const rootDir = await fs.mkdtemp(path.join(os.tmpdir(), 'hancodeai-readiness-'));
  const quotas = new QuotaStore(rootDir);
  await quotas.createStudent('s1', { daily: 1, weekly: 1 });
  const settingsStore = { getCredentialsForUser: async () => ({ ai: {}, credentials: {} }) };
  const engine = new JobEngine({ rootDir, quotaStore: quotas, settingsStore, runners: { 'luogu-record-fix': async () => ({}) } });
  await assert.rejects(
    () => engine.submit({ user: { username: 's1', role: 'student' }, workflow: 'luogu-record-fix', target: '123' }),
    error => error.code === 'WORKFLOW_CONFIGURATION_REQUIRED' && error.status === 409,
  );
  assert.equal((await quotas.get('s1')).daily.reserved, 0);
  const listed = await engine.listWorkflows({ username: 's1', role: 'student' });
  assert.equal(listed[0].ready, false);
  assert.deepEqual(listed[0].missing, ['aiBaseUrl', 'aiApiKey', 'recordFixModel', 'luoguCookie']);
});
