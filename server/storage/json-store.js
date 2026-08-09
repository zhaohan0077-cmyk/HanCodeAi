import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

const queues = new Map();

export async function readJson(file, fallback) {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch (error) {
    if (error?.code === 'ENOENT') return structuredClone(fallback);
    throw error;
  }
}

export function updateJson(file, fallback, mutator) {
  const key = path.resolve(file);
  const previous = queues.get(key) || Promise.resolve();
  const next = previous.then(async () => {
    const current = await readJson(key, fallback);
    const result = await mutator(current);
    await atomicWriteJson(key, current);
    return result;
  });
  queues.set(key, next.catch(() => {}));
  return next;
}

export async function atomicWriteJson(file, value) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const temp = `${file}.${process.pid}.${crypto.randomUUID()}.tmp`;
  await fs.writeFile(temp, `${JSON.stringify(value, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
  await fs.rename(temp, file);
  if (process.platform !== 'win32') await fs.chmod(file, 0o600);
}
