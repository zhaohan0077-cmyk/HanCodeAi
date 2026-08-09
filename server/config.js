import path from 'node:path';

const DEFAULT_PORT = 3927;

export function loadConfig(env = process.env, rootDir = path.resolve('.')) {
  const projectRoot = path.resolve(rootDir);
  const containerMode = env.HANCODEAI_CONTAINER === 'true';
  const host = String(env.HANCODEAI_HOST || '127.0.0.1').trim();
  if (host !== '127.0.0.1' && !(containerMode && host === '0.0.0.0')) {
    throw new Error('HANCODEAI_HOST must be 127.0.0.1, or 0.0.0.0 in container mode');
  }

  const port = parseInteger(env.HANCODEAI_PORT, DEFAULT_PORT, 'port', 1, 65535);
  const dataDir = insideProject(projectRoot, env.HANCODEAI_DATA_DIR || 'data');
  const workspaceDir = insideProject(projectRoot, env.HANCODEAI_WORKSPACE_DIR || 'workspace');
  const sessionSecret = String(env.HANCODEAI_SESSION_SECRET || '').trim();
  if (sessionSecret && sessionSecret.length < 32) {
    throw new Error('HANCODEAI_SESSION_SECRET must contain at least 32 characters');
  }

  return Object.freeze({
    rootDir: projectRoot,
    host,
    port,
    dataDir,
    workspaceDir,
    sessionSecret,
    maxRunningJobs: parseInteger(env.HANCODEAI_MAX_RUNNING_JOBS, 3, 'max running jobs', 1, 16),
    timezone: String(env.HANCODEAI_TIMEZONE || 'Asia/Shanghai').trim(),
    pythonBin: String(env.HANCODEAI_PYTHON_BIN || (process.platform === 'win32' ? 'python' : 'python3')).trim(),
    ai: Object.freeze({
      baseUrl: String(env.HANCODEAI_AI_BASE_URL || '').trim(),
      apiKey: String(env.HANCODEAI_AI_API_KEY || '').trim(),
      recordFixModel: String(env.HANCODEAI_RECORD_FIX_MODEL || '').trim(),
      plagiarismModel: String(env.HANCODEAI_PLAGIARISM_MODEL || '').trim(),
    }),
    credentials: Object.freeze({
      luoguClientId: String(env.HANCODEAI_LUOGU_CLIENT_ID || '').trim(),
      luoguUid: String(env.HANCODEAI_LUOGU_UID || '').trim(),
      vjudgeJsessionId: String(env.HANCODEAI_VJUDGE_JSESSIONID || '').trim(),
      atcoderRevelSession: String(env.HANCODEAI_ATCODER_REVEL_SESSION || '').trim(),
    }),
  });
}

function insideProject(projectRoot, candidate) {
  const resolved = path.resolve(projectRoot, candidate);
  const relative = path.relative(projectRoot, resolved);
  if (relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error('Runtime paths must stay inside the HanCodeAi project root');
  }
  return resolved;
}

function parseInteger(value, fallback, label, min, max) {
  if (value === undefined || value === null || String(value).trim() === '') return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new Error(`Invalid ${label}`);
  }
  return parsed;
}
