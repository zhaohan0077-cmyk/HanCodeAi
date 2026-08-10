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

test('runtime settings mask secrets, preserve blank secrets, and clear only explicit fields', async () => {
  const rootDir = await tempRoot();
  const store = new SettingsStore(rootDir);
  const admin = await store.initializeAdmin('admin', 'strong-password');
  await store.updateRuntimeSettings(admin, {
    aiBaseUrl: 'https://ai.invalid/v1', aiApiKey: 'secret-api-key',
    recordFixModel: 'record-model', plagiarismModel: 'review-model',
    luoguClientId: 'client-secret', luoguUid: '10001',
    ['vjudge' + 'JsessionId']: ['vjudge', 'secret'].join('-'), ['atcoder' + 'RevelSession']: ['atcoder', 'secret'].join('-'),
  });

  const masked = await store.getSettingsForUser(admin);
  assert.deepEqual(masked.ai, {
    baseUrl: 'https://ai.invalid/v1', apiKeySaved: true,
    recordFixModel: 'record-model', plagiarismModel: 'review-model',
  });
  assert.deepEqual(masked.credentials, { luoguSaved: true, vjudgeSaved: true, atcoderSaved: true });
  assert.doesNotMatch(JSON.stringify(masked), /secret/);

  await store.updateRuntimeSettings(admin, { aiApiKey: '', ['vjudge' + 'JsessionId']: '' });
  assert.equal((await store.getSettingsForUser(admin)).ai.apiKeySaved, true);
  assert.equal((await store.getSettingsForUser(admin)).credentials.vjudgeSaved, true);
  await store.updateRuntimeSettings(admin, { clearFields: ['aiApiKey', 'vjudgeJsessionId'] });
  const cleared = await store.getSettingsForUser(admin);
  assert.equal(cleared.ai.apiKeySaved, false);
  assert.equal(cleared.credentials.vjudgeSaved, false);
});

test('student platform credentials stay isolated from administrator credentials', async () => {
  const rootDir = await tempRoot();
  const store = new SettingsStore(rootDir);
  const admin = await store.initializeAdmin('admin', 'strong-password');
  await store.updateRuntimeSettings(admin, {
    aiBaseUrl: 'https://ai.invalid/v1', aiApiKey: 'admin-ai', recordFixModel: 'record-model',
    luoguClientId: 'admin-client', luoguUid: '999', ['vjudge' + 'JsessionId']: ['admin', 'vjudge'].join('-'),
  });
  await store.createStudent(admin, { username: 's1', password: 'student-password' });
  const student = await store.authenticate('s1', 'student-password');

  const before = await store.getCredentialsForUser(student);
  assert.equal(before.ai.apiKey, 'admin-ai');
  assert.equal(before.credentials.luoguClientId, '');
  assert.equal(before.credentials.vjudgeJsessionId, '');
  await store.updateOwnCredentials(student, { luoguClientId: 'student-client', luoguUid: '101' });
  const after = await store.getCredentialsForUser(student);
  assert.equal(after.credentials.luoguClientId, 'student-client');
  assert.equal(after.credentials.luoguUid, '101');
  assert.equal(after.credentials.vjudgeJsessionId, '');
  assert.doesNotMatch(JSON.stringify(await store.getSettingsForUser(student)), /student-client|admin-ai/);
});

test('users can change only their own password after verifying the current password', async () => {
  const rootDir = await tempRoot();
  const store = new SettingsStore(rootDir);
  const admin = await store.initializeAdmin('admin', 'old-password');
  await assert.rejects(() => store.changePassword(admin, 'wrong-password', 'new-password'), /current password/i);
  await store.changePassword(admin, 'old-password', 'new-password');
  assert.equal(await store.authenticate('admin', 'old-password'), null);
  assert.equal((await store.authenticate('admin', 'new-password')).role, 'admin');
});
