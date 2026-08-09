import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';

test('public tree contains no symlinks, secrets, runtime data, or parent imports', async () => {
  const findings = [];
  await walk('.', findings, path.resolve('.'));
  assert.deepEqual(findings, []);
});

async function walk(dir, findings, root) {
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    if (['node_modules', '.git', '__pycache__'].includes(entry.name)) continue;
    const file = path.join(dir, entry.name);
    const stat = await fs.lstat(file);
    if (stat.isSymbolicLink()) { findings.push(`${file}:symlink`); continue; }
    if (entry.isDirectory()) { await walk(file, findings, root); continue; }
    if (/\.(?:apk|pem|key|p12|crt|zip|tgz|tar\.gz)$/i.test(entry.name)) findings.push(`${file}:forbidden-extension`);
    if (file.replaceAll('\\','/').startsWith('data/') && entry.name.endsWith('.json')) findings.push(`${file}:runtime-data`);
    if (/\.(?:js|py|md|json|ya?ml|sh|example|txt)$/i.test(entry.name)) {
      const text = await fs.readFile(file, 'utf8');
      for (const match of text.matchAll(/from\s+['"](\.[^'"]+)['"]/g)) {
        const target = path.resolve(path.dirname(file), match[1]);
        if (path.relative(root, target).startsWith('..')) findings.push(`${file}:parent-import`);
      }
      if (/BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY/.test(text)) findings.push(`${file}:private-key`);
    }
  }
}
