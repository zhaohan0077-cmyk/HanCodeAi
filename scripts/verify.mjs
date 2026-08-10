import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = path.resolve(import.meta.dirname, '..');
const tests = fs.readdirSync(path.join(rootDir, 'test'))
  .filter(name => name.endsWith('.test.js'))
  .sort()
  .map(name => path.join('test', name));

run(process.execPath, ['--test', ...tests]);
for (const file of collect(path.join(rootDir, 'server'), '.js')) run(process.execPath, ['--check', path.relative(rootDir, file)]);
run(process.execPath, ['scripts/scan-secrets.mjs']);
const python = process.platform === 'win32' ? 'python' : 'python3';
run(python, ['-m', 'compileall', '-q', 'workflows']);
run(python, ['-m', 'unittest', 'discover', '-s', 'test', '-p', 'python_*_test.py', '-v']);

function run(command, args) {
  const result = spawnSync(command, args, { cwd: rootDir, stdio: 'inherit', shell: false });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}

function collect(dir, suffix) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const file = path.join(dir, entry.name);
    return entry.isDirectory() ? collect(file, suffix) : entry.name.endsWith(suffix) ? [file] : [];
  });
}
