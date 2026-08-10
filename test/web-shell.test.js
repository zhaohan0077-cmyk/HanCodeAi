import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createApp } from '../server/app.js';
import { SettingsStore } from '../server/stores/settings-store.js';
import { QuotaStore } from '../server/stores/quota-store.js';

test('web root serves the responsive administrator and student workbench without excluded clients', async t => {
  const rootDir = path.resolve('.');
  const app = createApp({
    rootDir, config: { sessionSecret: 'x'.repeat(64) },
    stores: { settings: new SettingsStore(rootDir), quotas: new QuotaStore(rootDir) }, jobs: null,
  });
  const server = app.listen(0, '127.0.0.1'); t.after(() => server.close());
  await new Promise(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const response = await fetch(`${base}/`); const html = await response.text();
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /text\/html/);
  for (const id of ['appShell', 'loginDialog', 'homePage', 'queuePage', 'settingsPage', 'accountPage', 'runDialog', 'jobDetailDialog', 'cookieGuideDialog']) {
    assert.match(html, new RegExp(`id=["']${id}["']`), id);
  }
  assert.match(html, /管理员|学生/);
  assert.match(html, /评测记录订正/);
  assert.match(html, /查重/);
  for (const forbidden of ['manifest.webmanifest', 'serviceWorker', '普通教师', '成员信息', '网络设置', 'CSP', '预制包', '班级管理']) {
    assert.equal(html.includes(forbidden), false, forbidden);
  }
  assert.equal((await fetch(`${base}/styles.css`)).status, 200);
  assert.equal((await fetch(`${base}/app.js`)).status, 200);
  assert.equal((await fetch(`${base}/missing-page`)).status, 404);
});
