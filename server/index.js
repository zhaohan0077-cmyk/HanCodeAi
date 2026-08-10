import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './config.js';
import { SettingsStore } from './stores/settings-store.js';
import { QuotaStore } from './stores/quota-store.js';
import { JobEngine } from './jobs/job-engine.js';
import { createRunners } from './jobs/runners.js';
import { createApp } from './app.js';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const config = loadConfig(process.env, rootDir);
if (!config.sessionSecret) throw new Error('HANCODEAI_SESSION_SECRET is required');
const settings = new SettingsStore(rootDir);
const quotas = new QuotaStore(rootDir, { timezone: config.timezone });
if (!await settings.hasAccounts()) {
  const username = process.env.HANCODEAI_BOOTSTRAP_ADMIN || 'admin';
  const password = process.env.HANCODEAI_BOOTSTRAP_PASSWORD || '';
  if (!password) throw new Error('HANCODEAI_BOOTSTRAP_PASSWORD is required for the first start');
  await settings.initializeAdmin(username, password);
}
const jobs = new JobEngine({
  rootDir, quotaStore: quotas, settingsStore: settings, maxRunning: config.maxRunningJobs,
  runners: createRunners({ rootDir, config, settings }),
});
const app = createApp({ rootDir, config, stores: { settings, quotas }, jobs });
const server = app.listen(config.port, config.host, () => console.log(`HanCodeAi listening on http://${config.host}:${config.port}`));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(() => process.exit(0)));
