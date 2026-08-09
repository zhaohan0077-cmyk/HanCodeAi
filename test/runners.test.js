import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRunners } from '../server/jobs/runners.js';

test('all five workflow runners are registered', () => {
  const runners = createRunners({ rootDir: path.resolve('.'), config: { pythonBin: 'python', ai: {}, credentials: {} } });
  assert.deepEqual(Object.keys(runners).sort(), [
    'atcoder-record-fix', 'luogu-plagiarism-check', 'luogu-record-fix',
    'vjudge-plagiarism-check', 'vjudge-record-fix',
  ]);
});

test('public source has no excluded private feature symbols', async () => {
  const roots = ['server', 'workflows'];
  let text = '';
  for (const root of roots) text += await readTree(root);
  const forbiddenSymbols = [
    ['luogu', 'ProxyUrl'].join(''),
    ['HEYCODE', '_LUOGU_', 'PROXY_URL'].join(''),
    ['/api/', 'classes'].join(''),
    ['member', '-info'].join(''),
    ['csp', '-grade'].join(''),
    ['prep', '-package'].join(''),
  ];
  for (const forbidden of forbiddenSymbols) {
    assert.equal(text.includes(forbidden), false, forbidden);
  }
});

async function readTree(dir) {
  let result = '';
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) result += await readTree(file);
    else if (/\.(js|py)$/.test(entry.name)) result += await fs.readFile(file, 'utf8');
  }
  return result;
}
