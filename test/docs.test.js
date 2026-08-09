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
});

test('manual GitHub upload guide contains the complete local flow', async () => {
  const text = await fs.readFile('docs/github-upload-guide.md', 'utf8');
  for (const command of ['git init -b main', 'git add .', 'git diff --cached --check', 'git remote add origin', 'git push -u origin main', 'git tag v0.1.0']) assert.ok(text.includes(command), command);
});
