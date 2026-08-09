import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { QuotaStore } from '../server/stores/quota-store.js';

async function makeStore() {
  const rootDir = await fs.mkdtemp(path.join(os.tmpdir(), 'hancodeai-quota-'));
  return new QuotaStore(rootDir, { timezone: 'Asia/Shanghai' });
}

const now = new Date('2026-08-10T02:00:00Z');

test('temporary quota is consumed before daily and weekly quota', async () => {
  const store = await makeStore();
  await store.createStudent('s1', { daily: 1, weekly: 2 });
  await store.grantTemporary('s1', 1);
  await store.reserve('s1', 'job-1', now);
  const summary = await store.settle('job-1', 'succeeded', now);
  assert.equal(summary.temporary.remaining, 0);
  assert.equal(summary.daily.remaining, 1);
  assert.equal(summary.weekly.remaining, 2);
});

test('normal reservations require both daily and weekly capacity', async () => {
  const store = await makeStore();
  await store.createStudent('s1', { daily: 1, weekly: 1 });
  await store.reserve('s1', 'job-1', now);
  await assert.rejects(() => store.reserve('s1', 'job-2', now), error => error.code === 'STUDENT_QUOTA_EXHAUSTED');
  const summary = await store.settle('job-1', 'succeeded', now);
  assert.equal(summary.daily.used, 1);
  assert.equal(summary.weekly.used, 1);
});

test('failed jobs release reservations and settlement is idempotent', async () => {
  const store = await makeStore();
  await store.createStudent('s1', { daily: 1, weekly: 1 });
  await store.reserve('s1', 'job-1', now);
  await store.settle('job-1', 'failed', now);
  const summary = await store.settle('job-1', 'failed', now);
  assert.equal(summary.daily.used, 0);
  assert.equal(summary.daily.reserved, 0);
  await store.reserve('s1', 'job-2', now);
});

test('period changes do not charge a new day or week', async () => {
  const store = await makeStore();
  await store.createStudent('s1', { daily: 1, weekly: 1 });
  await store.reserve('s1', 'job-1', now);
  const later = new Date('2026-08-17T02:00:00Z');
  const summary = await store.settle('job-1', 'succeeded', later);
  assert.equal(summary.daily.used, 0);
  assert.equal(summary.weekly.used, 0);
});
