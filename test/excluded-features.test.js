import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

test('runtime and web client contain only the public feature whitelist', async () => {
  const text = `${await readTree('server')}\n${await readTree('public')}`;
  const forbidden = [
    ['class', 'Page'].join(''), ['member', 'Info'].join(''), ['network', 'Form'].join(''),
    ['csp', 'Grade'].join(''), ['prep', 'Package'].join(''), ['service', 'Worker'].join(''),
    ['manifest', '.webmanifest'].join(''), ['android', 'Dispatch'].join(''),
  ];
  for (const marker of forbidden) assert.equal(text.toLowerCase().includes(marker.toLowerCase()), false, marker);
  for (const filename of ['manifest.webmanifest', 'sw.js']) {
    await assert.rejects(() => fs.access(path.join('public', filename)));
  }
});

async function readTree(dir) {
  let result = '';
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) result += await readTree(file);
    else if (/\.(?:js|html|css|svg)$/i.test(entry.name)) result += await fs.readFile(file, 'utf8');
  }
  return result;
}
