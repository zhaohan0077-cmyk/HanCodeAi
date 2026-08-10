import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { canRunWorkflow, getWorkflow, listWorkflowsForRole } from './workflow-definitions.js';
import { evaluateWorkflowReadiness } from './readiness.js';

export class JobEngine {
  constructor({ rootDir, quotaStore, settingsStore = null, runners = {}, maxRunning = 3 }) {
    this.rootDir = rootDir;
    this.runsDir = path.join(rootDir, 'workspace', 'runs');
    this.quotaStore = quotaStore;
    this.settingsStore = settingsStore;
    this.runners = runners;
    this.maxRunning = maxRunning;
    this.jobs = new Map();
    this.queue = [];
    this.running = 0;
    this.idleWaiters = [];
  }

  async submit({ user, workflow, target, options = {} }) {
    if (!canRunWorkflow(user?.role, workflow)) throw jobError('WORKFLOW_FORBIDDEN', 'Workflow is not available for this account', 403);
    if (!this.runners[workflow]) throw jobError('WORKFLOW_UNAVAILABLE', 'Workflow runner is not configured', 503);
    if (this.settingsStore) {
      const readiness = evaluateWorkflowReadiness(workflow, await this.settingsStore.getCredentialsForUser(user));
      if (!readiness.ready) throw jobError('WORKFLOW_CONFIGURATION_REQUIRED', readiness.message, 409);
    }
    const cleanTarget = String(target || '').trim();
    if (!cleanTarget || cleanTarget.length > 1000) throw jobError('INVALID_TARGET', 'A valid target is required');
    const id = crypto.randomUUID();
    if (user.role === 'student') await this.quotaStore.reserve(user.username, id);
    const definition = getWorkflow(workflow);
    const job = {
      id, workflow, title: definition.title, target: cleanTarget,
      owner: user.username, ownerRole: user.role, status: 'queued',
      submittedAt: new Date().toISOString(), startedAt: null, completedAt: null,
      logs: [], artifacts: [], summary: '', error: null, options: sanitizeOptions(options),
    };
    this.jobs.set(id, job);
    await this.persist(job);
    this.queue.push(job);
    this.pump();
    return publicJob(job, user);
  }

  list(user) { return [...this.jobs.values()].filter(job => canView(job, user)).map(job => publicJob(job, user)); }
  async listWorkflows(user) {
    const definitions = listWorkflowsForRole(user?.role);
    if (!this.settingsStore) return definitions.map(item => ({ ...item, ready: true, missing: [], readinessMessage: '配置已就绪' }));
    const runtime = await this.settingsStore.getCredentialsForUser(user);
    return definitions.map(item => {
      const readiness = evaluateWorkflowReadiness(item.id, runtime);
      return { ...item, ready: readiness.ready, missing: readiness.missing, readinessMessage: readiness.message };
    });
  }
  get(id, user) { const job = this.jobs.get(id); return job && canView(job, user) ? publicJob(job, user) : null; }
  getInternal(id, user) { const job = this.jobs.get(id); return job && canView(job, user) ? job : null; }

  async delete(id, user) {
    const job = this.getInternal(id, user);
    if (!job) return false;
    if (['queued', 'running'].includes(job.status)) throw jobError('JOB_ACTIVE', 'Active jobs cannot be deleted', 409);
    this.jobs.delete(id);
    await fs.rm(path.join(this.runsDir, id), { recursive: true, force: true });
    return true;
  }

  async waitForIdle() {
    if (!this.queue.length && this.running === 0) return;
    await new Promise(resolve => this.idleWaiters.push(resolve));
  }

  pump() {
    while (this.running < this.maxRunning && this.queue.length) {
      const job = this.queue.shift(); this.running += 1;
      this.execute(job).finally(() => {
        this.running -= 1; this.pump();
        if (!this.queue.length && this.running === 0) this.idleWaiters.splice(0).forEach(resolve => resolve());
      });
    }
  }

  async execute(job) {
    const runDir = path.join(this.runsDir, job.id);
    try {
      await fs.mkdir(runDir, { recursive: true });
      job.status = 'running'; job.startedAt = new Date().toISOString();
      addLog(job, '任务开始'); await this.persist(job);
      const result = await this.runners[job.workflow]({ job: structuredClone(job), runDir, log: message => addLog(job, message) });
      job.status = 'succeeded'; job.completedAt = new Date().toISOString();
      job.artifacts = Array.isArray(result?.artifacts) ? result.artifacts.map(safeFilename) : [];
      job.summary = String(result?.summary || '').slice(0, 4000);
      if (result?.titleSuffix) job.title = `${getWorkflow(job.workflow).title}-${String(result.titleSuffix).slice(0, 80)}`;
      if (job.ownerRole === 'student') await this.quotaStore.settle(job.id, 'succeeded');
      addLog(job, '任务完成');
    } catch (error) {
      job.status = 'failed'; job.completedAt = new Date().toISOString();
      job.error = { code: error.code || 'WORKFLOW_FAILED', message: String(error.message || 'Workflow failed').slice(0, 500) };
      if (job.ownerRole === 'student') await this.quotaStore.settle(job.id, 'failed').catch(() => {});
      addLog(job, `任务失败：${job.error.code}`);
    }
    await this.persist(job);
  }

  async persist(job) {
    const dir = path.join(this.runsDir, job.id); await fs.mkdir(dir, { recursive: true });
    const safe = { ...job }; delete safe.options?.prompt;
    await fs.writeFile(path.join(dir, 'run.json'), `${JSON.stringify(safe, null, 2)}\n`, { mode: 0o600 });
  }
}

function canView(job, user) { return user?.role === 'admin' || (user?.username && user.username.toLowerCase() === job.owner.toLowerCase()); }
function publicJob(job) { const { options, ...safe } = job; return structuredClone(safe); }
function sanitizeOptions(options) { return { advancedModel: Boolean(options?.advancedModel), prompt: String(options?.prompt || '').slice(0, 4000) }; }
function addLog(job, message) { job.logs.push({ at: new Date().toISOString(), message: String(message).replace(/[\r\n]+/g, ' ').slice(0, 500) }); if (job.logs.length > 200) job.logs.shift(); }
function safeFilename(value) { const name = path.basename(String(value)); if (!name || name !== value) throw jobError('INVALID_ARTIFACT', 'Invalid artifact path'); return name; }
function jobError(code, message, status = 400) { const error = new Error(message); error.code = code; error.status = status; return error; }
