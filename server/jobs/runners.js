import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';

const IDS = ['luogu-record-fix', 'vjudge-record-fix', 'atcoder-record-fix', 'luogu-plagiarism-check', 'vjudge-plagiarism-check'];

export function createRunners({ rootDir, config }) {
  return Object.fromEntries(IDS.map(id => [id, context => runPython(id, context, rootDir, config)]));
}

async function runPython(workflow, { job, runDir, log }, rootDir, config) {
  const inputFile = path.join(runDir, 'input.json');
  const outputFile = path.join(runDir, 'output.json');
  await fs.writeFile(inputFile, JSON.stringify({
    workflow, target: job.target, options: job.options,
    actor: { username: job.owner, role: job.ownerRole },
  }), { mode: 0o600 });
  log('正在采集目标平台数据');
  const env = {
    ...process.env,
    HANCODEAI_AI_BASE_URL: config.ai.baseUrl,
    HANCODEAI_AI_API_KEY: config.ai.apiKey,
    HANCODEAI_RECORD_FIX_MODEL: config.ai.recordFixModel,
    HANCODEAI_PLAGIARISM_MODEL: config.ai.plagiarismModel,
    HANCODEAI_LUOGU_CLIENT_ID: config.credentials.luoguClientId,
    HANCODEAI_LUOGU_UID: config.credentials.luoguUid,
    HANCODEAI_VJUDGE_JSESSIONID: config.credentials.vjudgeJsessionId,
    HANCODEAI_ATCODER_REVEL_SESSION: config.credentials.atcoderRevelSession,
  };
  await spawnChecked(config.pythonBin, [path.join(rootDir, 'workflows', 'run.py'), inputFile, outputFile], { cwd: runDir, env });
  const result = JSON.parse(await fs.readFile(outputFile, 'utf8'));
  if (!result.ok) {
    const error = new Error(result.error?.message || 'Workflow failed');
    error.code = result.error?.code || 'WORKFLOW_FAILED';
    throw error;
  }
  log('已生成最终产物');
  return result.result;
}

function spawnChecked(command, args, options) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { ...options, shell: false, stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '';
    child.stderr.on('data', chunk => { stderr = `${stderr}${chunk}`.slice(-4000); });
    child.on('error', reject);
    child.on('close', code => code === 0 ? resolve() : reject(new Error(`Python workflow exited with code ${code}: ${stderr.replace(/[\r\n]+/g, ' ').slice(0, 500)}`)));
  });
}
