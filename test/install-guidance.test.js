import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

test('container ships the web client and runtime credentials are configured in the webpage', async () => {
  const dockerfile = await fs.readFile('Dockerfile', 'utf8');
  const env = await fs.readFile('.env.example', 'utf8');
  const install = await fs.readFile('scripts/install.sh', 'utf8');
  assert.match(dockerfile, /COPY public \.\/public/);
  assert.doesNotMatch(env, /HANCODEAI_AI_API_KEY|HANCODEAI_VJUDGE_JSESSIONID/);
  assert.match(install, /浏览器/);
  assert.match(install, /设置/);
  assert.match(install, /HTTP.*不代表.*工作流/);
});
