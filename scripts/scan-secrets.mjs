import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const excluded = new Set(['.git', 'node_modules', '__pycache__', 'data', 'workspace']);
const findings = [];
const rules = [
  ['private-key', /BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY/],
  ['openai-style-key', /\bsk-[A-Za-z0-9_-]{20,}\b/],
  ['github-token', /\bgh[ps]_[A-Za-z0-9]{30,}\b/],
  ['cookie-assignment', /(?:__client_id|JSESSIONID|REVEL_SESSION)\s*[:=]\s*["'][^"']{8,}["']/i],
  ['private-product-name', new RegExp(['Hey', 'CodeAI'].join(''), 'i')],
  ['private-server-address', new RegExp(['104', '243', '24', '238'].join('\\.'))],
  ['private-domain', new RegExp(['heyai', 'zhaohans', 'cn'].join('\\.'), 'i')],
  ['retired-account', new RegExp(['sjwkk', 'mwjmm-png'].join(''), 'i')],
  ['private-email-relay', new RegExp(['privaterelay', 'appleid', 'com'].join('\\.'), 'i')],
  ['private-workspace-path', new RegExp(['临时', '项目'].join(''), 'i')],
];

walk(root);
if (findings.length) {
  for (const item of findings) console.error(`${item.file}: ${item.rule}`);
  process.exit(1);
}
console.log('Secret scan passed.');

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (excluded.has(entry.name)) continue;
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) { walk(file); continue; }
    if (entry.isSymbolicLink()) { findings.push({ file: relative(file), rule: 'symlink' }); continue; }
    if (/\.(?:png|jpg|gif|ico|woff2?)$/i.test(entry.name)) continue;
    const text = fs.readFileSync(file, 'utf8');
    for (const [rule, expression] of rules) if (expression.test(text)) findings.push({ file: relative(file), rule });
  }
}

function relative(file) { return path.relative(root, file).replaceAll('\\', '/'); }
