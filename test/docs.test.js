import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

test('README leads with record correction, quotas, then plagiarism', async () => {
  const text = await fs.readFile('README.md', 'utf8');
  assert.ok(text.indexOf('评测记录订正') < text.indexOf('学生限额'));
  assert.ok(text.indexOf('学生限额') < text.indexOf('查重'));
  for (const id of ['luogu-record-fix','vjudge-record-fix','atcoder-record-fix','luogu-plagiarism-check','vjudge-plagiarism-check']) assert.ok(text.includes(id), id);
  assert.match(text, /127\.0\.0\.1:3927/);
  assert.match(text, /Codex|Hermes/);
  assert.match(text, /无遥测/);
  assert.match(text, /网页|浏览器/);
  assert.match(text, /设置/);
  assert.doesNotMatch(text, /编辑[^\n]*\.env[^\n]*(?:AI|Cookie)/i);
});

test('agent guide completes installation through private browser settings', async () => {
  const text = await fs.readFile('docs/agent-install.md', 'utf8');
  assert.match(text, /浏览器/);
  assert.match(text, /SSH.*端口转发/i);
  assert.match(text, /不要.*聊天.*(?:API Key|Cookie)/i);
  assert.match(text, /洛谷.*VJudge.*AtCoder/s);
  assert.match(text, /HTTP.*不代表.*工作流/s);
});

test('manual GitHub upload guide covers safe replacement and fresh repository flows', async () => {
  const text = await fs.readFile('docs/github-upload-guide.md', 'utf8');
  for (const command of ['git add -A', 'git init -b main', 'git add .', 'git diff --cached --check', 'git remote add origin', 'git push -u origin main', 'git tag -a v0.2.0']) assert.ok(text.includes(command), command);
  assert.match(text, /zhaohan0077-cmyk\/HanCodeAi/);
  assert.match(text, /保留本地仓库里的 `.git`/);
});

test('README clone command points to the public repository', async () => {
  const text = await fs.readFile('README.md', 'utf8');
  assert.match(text, /git clone https:\/\/github\.com\/zhaohan0077-cmyk\/HanCodeAi\.git/);
  assert.doesNotMatch(text, /YOUR_GITHUB_NAME/);
});

test('CI creates an untracked env file before validating Compose', async () => {
  const text = await fs.readFile('.github/workflows/ci.yml', 'utf8');
  const envIndex = text.indexOf('cp .env.example .env');
  const composeIndex = text.indexOf('docker compose config');
  assert.ok(envIndex >= 0, 'CI must create .env from the public template');
  assert.ok(envIndex < composeIndex, 'CI must create .env before Compose validation');
});

test('CI uses the current Node 24 based official actions', async () => {
  const text = await fs.readFile('.github/workflows/ci.yml', 'utf8');
  for (const action of ['actions/checkout@v7', 'actions/setup-node@v7', 'actions/setup-python@v7']) {
    assert.ok(text.includes(action), action);
  }
});
