import path from 'node:path';
import { readJson, updateJson } from '../storage/json-store.js';
import { hashPassword, verifyPassword } from '../auth/passwords.js';

const EMPTY_SETTINGS = { version: 2, accounts: [], runtime: {} };
const SECRET_FIELDS = ['aiApiKey', 'luoguClientId', 'luoguUid', 'vjudgeJsessionId', 'atcoderRevelSession'];
const PERSONAL_FIELDS = ['luoguClientId', 'luoguUid', 'vjudgeJsessionId', 'atcoderRevelSession'];
const TEXT_FIELDS = ['aiBaseUrl', 'recordFixModel', 'plagiarismModel'];

export class SettingsStore {
  constructor(rootDir) { this.file = path.join(rootDir, 'data', 'settings.json'); }

  async hasAccounts() {
    return normalizeSettings(await readJson(this.file, EMPTY_SETTINGS)).accounts.length > 0;
  }

  async initializeAdmin(username, password) {
    const normalized = normalizeUsername(username);
    return updateJson(this.file, EMPTY_SETTINGS, settings => {
      normalizeSettings(settings);
      if (settings.accounts.length) throw settingsError('ADMIN_EXISTS', 'Administrator already exists');
      const account = createAccount(normalized, 'admin', password);
      settings.accounts.push(account);
      return publicAccount(account);
    });
  }

  async authenticate(username, password) {
    const normalized = normalizeUsername(username);
    const settings = normalizeSettings(await readJson(this.file, EMPTY_SETTINGS));
    const account = settings.accounts.find(item => item.username.toLowerCase() === normalized.toLowerCase());
    return account && verifyPassword(password, account.passwordHash) ? publicAccount(account) : null;
  }

  async changePassword(actor, currentPassword, newPassword) {
    requireLogin(actor);
    return updateJson(this.file, EMPTY_SETTINGS, settings => {
      normalizeSettings(settings);
      const account = settings.accounts.find(item => item.username.toLowerCase() === actor.username.toLowerCase());
      if (!account || !verifyPassword(currentPassword, account.passwordHash)) {
        throw settingsError('CURRENT_PASSWORD_INVALID', 'Current password is incorrect');
      }
      account.passwordHash = hashPassword(newPassword);
      account.updatedAt = new Date().toISOString();
      return publicAccount(account);
    });
  }

  async getSettingsForUser(actor) {
    requireLogin(actor);
    const settings = normalizeSettings(await readJson(this.file, EMPTY_SETTINGS));
    if (actor.role === 'admin') return maskAdminSettings(settings.runtime);
    const account = requireAccount(settings, actor.username);
    return { credentials: credentialStatus(account.credentials) };
  }

  async updateRuntimeSettings(actor, input = {}) {
    requireAdmin(actor);
    return updateJson(this.file, EMPTY_SETTINGS, settings => {
      normalizeSettings(settings);
      for (const field of TEXT_FIELDS) {
        if (Object.hasOwn(input, field)) settings.runtime[field] = cleanText(input[field], field, 500);
      }
      updateSecrets(settings.runtime, input, SECRET_FIELDS);
      return maskAdminSettings(settings.runtime);
    });
  }

  async updateOwnCredentials(actor, input = {}) {
    requireLogin(actor);
    if (actor.role !== 'student') throw settingsError('STUDENT_REQUIRED', 'Student account required', 403);
    return updateJson(this.file, EMPTY_SETTINGS, settings => {
      normalizeSettings(settings);
      const account = requireAccount(settings, actor.username);
      updateSecrets(account.credentials, input, PERSONAL_FIELDS);
      account.updatedAt = new Date().toISOString();
      return { credentials: credentialStatus(account.credentials) };
    });
  }

  async getCredentialsForUser(actor) {
    requireLogin(actor);
    const settings = normalizeSettings(await readJson(this.file, EMPTY_SETTINGS));
    const account = requireAccount(settings, actor.username);
    return {
      ai: {
        baseUrl: settings.runtime.aiBaseUrl,
        apiKey: settings.runtime.aiApiKey,
        recordFixModel: settings.runtime.recordFixModel,
        plagiarismModel: settings.runtime.plagiarismModel,
      },
      credentials: actor.role === 'admin'
        ? pickCredentials(settings.runtime)
        : pickCredentials(account.credentials),
    };
  }

  async listStudents(actor) {
    requireAdmin(actor);
    const settings = normalizeSettings(await readJson(this.file, EMPTY_SETTINGS));
    return settings.accounts.filter(item => item.role === 'student').map(publicAccount);
  }

  async createStudent(actor, input) {
    requireAdmin(actor);
    const username = normalizeUsername(input?.username);
    return updateJson(this.file, EMPTY_SETTINGS, settings => {
      normalizeSettings(settings);
      if (settings.accounts.some(item => item.username.toLowerCase() === username.toLowerCase())) {
        throw settingsError('ACCOUNT_EXISTS', 'Account already exists');
      }
      const account = createAccount(username, 'student', input?.password);
      settings.accounts.push(account);
      return publicAccount(account);
    });
  }

  async updateStudent(actor, username, input = {}) {
    requireAdmin(actor);
    const normalized = normalizeUsername(username);
    return updateJson(this.file, EMPTY_SETTINGS, settings => {
      normalizeSettings(settings);
      const account = settings.accounts.find(item => item.role === 'student' && item.username.toLowerCase() === normalized.toLowerCase());
      if (!account) throw settingsError('STUDENT_NOT_FOUND', 'Student not found', 404);
      if (input.password) account.passwordHash = hashPassword(input.password);
      account.updatedAt = new Date().toISOString();
      return publicAccount(account);
    });
  }

  async deleteStudent(actor, username) {
    requireAdmin(actor);
    const normalized = normalizeUsername(username);
    return updateJson(this.file, EMPTY_SETTINGS, settings => {
      normalizeSettings(settings);
      const index = settings.accounts.findIndex(item => item.role === 'student' && item.username.toLowerCase() === normalized.toLowerCase());
      if (index < 0) throw settingsError('STUDENT_NOT_FOUND', 'Student not found', 404);
      return publicAccount(settings.accounts.splice(index, 1)[0]);
    });
  }
}

function normalizeSettings(settings) {
  if (!settings || typeof settings !== 'object') throw settingsError('INVALID_SETTINGS', 'Invalid settings');
  settings.version = 2;
  if (!Array.isArray(settings.accounts)) settings.accounts = [];
  settings.runtime = normalizeRuntime(settings.runtime);
  for (const account of settings.accounts) account.credentials = normalizeCredentials(account.credentials);
  return settings;
}

function normalizeRuntime(value = {}) {
  const runtime = value && typeof value === 'object' ? value : {};
  for (const field of [...TEXT_FIELDS, ...SECRET_FIELDS]) runtime[field] = String(runtime[field] || '').trim();
  return runtime;
}

function normalizeCredentials(value = {}) {
  const credentials = value && typeof value === 'object' ? value : {};
  for (const field of PERSONAL_FIELDS) credentials[field] = String(credentials[field] || '').trim();
  return credentials;
}

function updateSecrets(target, input, allowed) {
  const clear = new Set(Array.isArray(input.clearFields) ? input.clearFields.map(String) : []);
  for (const field of allowed) {
    if (clear.has(field)) target[field] = '';
    else if (Object.hasOwn(input, field) && String(input[field] || '').trim()) target[field] = cleanText(input[field], field, 4096);
  }
}

function maskAdminSettings(runtime) {
  return {
    ai: {
      baseUrl: runtime.aiBaseUrl,
      apiKeySaved: Boolean(runtime.aiApiKey),
      recordFixModel: runtime.recordFixModel,
      plagiarismModel: runtime.plagiarismModel,
    },
    credentials: credentialStatus(runtime),
  };
}

function credentialStatus(value) {
  return {
    luoguSaved: Boolean(value.luoguClientId && value.luoguUid),
    vjudgeSaved: Boolean(value.vjudgeJsessionId),
    atcoderSaved: Boolean(value.atcoderRevelSession),
  };
}

function pickCredentials(value) {
  return Object.fromEntries(PERSONAL_FIELDS.map(field => [field, String(value[field] || '')]));
}

function createAccount(username, role, password) {
  return { username, role, passwordHash: hashPassword(password), credentials: normalizeCredentials(), createdAt: new Date().toISOString() };
}

function publicAccount(account) {
  return { username: account.username, role: account.role, createdAt: account.createdAt };
}

function requireAccount(settings, username) {
  const account = settings.accounts.find(item => item.username.toLowerCase() === String(username).toLowerCase());
  if (!account) throw settingsError('ACCOUNT_NOT_FOUND', 'Account not found', 404);
  return account;
}

function normalizeUsername(value) {
  const username = String(value || '').trim();
  if (!/^[A-Za-z0-9_.-]{2,32}$/.test(username)) throw settingsError('INVALID_USERNAME', 'Username must contain 2 to 32 letters, digits, dots, dashes, or underscores');
  return username;
}

function cleanText(value, label, max) {
  const text = String(value || '').trim();
  if (text.length > max || /[\r\n\0]/.test(text)) throw settingsError('INVALID_SETTING', `Invalid ${label}`);
  return text;
}

function requireLogin(actor) {
  if (!actor?.username || !['admin', 'student'].includes(actor.role)) throw settingsError('AUTH_REQUIRED', 'Authentication required', 401);
}

function requireAdmin(actor) {
  requireLogin(actor);
  if (actor.role !== 'admin') throw settingsError('ADMIN_REQUIRED', 'Only an administrator can manage settings', 403);
}

function settingsError(code, message, status = 400) {
  const error = new Error(message); error.code = code; error.status = status; return error;
}
