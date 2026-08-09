import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { SettingsStore } from '../server/stores/settings-store.js';

async function tempRoot() {
  return fs.mkdtemp(path.join(os.tmpdir(), 'hancodeai-settings-'));
}

test('local bootstrap creates one administrator and authenticates locally', async () => {
  const rootDir = await tempRoot();
  const store = new SettingsStore(rootDir);
  assert.equal(await store.hasAccounts(), false);
  const admin = await store.initializeAdmin('admin', 'strong-password');
  assert.equal(await store.hasAccounts(), true);
  assert.deepEqual(admin, { username: 'admin', role: 'admin', createdAt: admin.createdAt });
  assert.equal((await store.authenticate('admin', 'strong-password')).role, 'admin');
  await assert.rejects(() => store.initializeAdmin('other', 'another-password'), /already exists/);
});

test('student credentials remain private and usernames are case-insensitively unique', async () => {
  const rootDir = await tempRoot();
  const store = new SettingsStore(rootDir);
  const admin = await store.initializeAdmin('admin', 'strong-password');
  const student = await store.createStudent(admin, { username: 'StudentOne', password: 'student-pass' });
  assert.equal(JSON.stringify(student).includes('student-pass'), false);
  assert.equal((await store.authenticate('studentone', 'student-pass')).role, 'student');
  await assert.rejects(
    () => store.createStudent(admin, { username: 'STUDENTONE', password: 'other-pass' }),
    /already exists/,
  );
});

test('students cannot manage accounts', async () => {
  const rootDir = await tempRoot();
  const store = new SettingsStore(rootDir);
  const admin = await store.initializeAdmin('admin', 'strong-password');
  await store.createStudent(admin, { username: 's1', password: 'student-pass' });
  const student = await store.authenticate('s1', 'student-pass');
  await assert.rejects(() => store.createStudent(student, { username: 's2', password: 'student-pass' }), /administrator/);
});
