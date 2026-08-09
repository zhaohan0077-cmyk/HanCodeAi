import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { loadConfig } from '../server/config.js';

test('manual installs default to loopback port 3927', () => {
  const rootDir = path.join(os.tmpdir(), 'hancodeai-config-default');
  const config = loadConfig({}, rootDir);
  assert.equal(config.host, '127.0.0.1');
  assert.equal(config.port, 3927);
  assert.equal(config.dataDir, path.join(rootDir, 'data'));
  assert.equal(config.workspaceDir, path.join(rootDir, 'workspace'));
});

test('container mode permits only the container wildcard override', () => {
  const rootDir = path.join(os.tmpdir(), 'hancodeai-config-container');
  const config = loadConfig({ HANCODEAI_CONTAINER: 'true', HANCODEAI_HOST: '0.0.0.0' }, rootDir);
  assert.equal(config.host, '0.0.0.0');
  assert.throws(() => loadConfig({ HANCODEAI_HOST: '0.0.0.0' }, rootDir), /container mode/);
});

test('runtime paths must stay inside the public project root', () => {
  const rootDir = path.join(os.tmpdir(), 'hancodeai-config-paths');
  assert.throws(
    () => loadConfig({ HANCODEAI_DATA_DIR: path.join(rootDir, '..', 'private-data') }, rootDir),
    /inside the HanCodeAi project root/,
  );
});

test('invalid ports and weak session secrets are rejected', () => {
  const rootDir = path.join(os.tmpdir(), 'hancodeai-config-validation');
  assert.throws(() => loadConfig({ HANCODEAI_PORT: '70000' }, rootDir), /port/);
  assert.throws(() => loadConfig({ HANCODEAI_SESSION_SECRET: 'short' }, rootDir), /32 characters/);
});
