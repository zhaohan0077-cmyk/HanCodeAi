import path from 'node:path';
import { readJson, updateJson } from '../storage/json-store.js';
import { hashPassword, verifyPassword } from '../auth/passwords.js';

const EMPTY_SETTINGS = { version: 1, accounts: [] };

export class SettingsStore {
  constructor(rootDir) {
    this.file = path.join(rootDir, 'data', 'settings.json');
  }

  async hasAccounts() {
    const settings = normalizeSettings(await readJson(this.file, EMPTY_SETTINGS));
    return settings.accounts.length > 0;
  }

  async initializeAdmin(username, password) {
    const normalized = normalizeUsername(username);
    return updateJson(this.file, EMPTY_SETTINGS, settings => {
      normalizeSettings(settings);
      if (settings.accounts.length) throw new Error('Administrator already exists');
      const account = createAccount(normalized, 'admin', password);
      settings.accounts.push(account);
      return publicAccount(account);
    });
  }

  async authenticate(username, password) {
    const normalized = normalizeUsername(username);
    const settings = normalizeSettings(await readJson(this.file, EMPTY_SETTINGS));
    const account = settings.accounts.find(item => item.username.toLowerCase() === normalized.toLowerCase());
    if (!account || !verifyPassword(password, account.passwordHash)) return null;
    return publicAccount(account);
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
        throw new Error('Account already exists');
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
      if (!account) throw new Error('Student not found');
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
      if (index < 0) throw new Error('Student not found');
      return publicAccount(settings.accounts.splice(index, 1)[0]);
    });
  }
}

function normalizeSettings(settings) {
  if (!settings || typeof settings !== 'object') throw new Error('Invalid settings');
  if (!Array.isArray(settings.accounts)) settings.accounts = [];
  return settings;
}

function createAccount(username, role, password) {
  return { username, role, passwordHash: hashPassword(password), createdAt: new Date().toISOString() };
}

function publicAccount(account) {
  return { username: account.username, role: account.role, createdAt: account.createdAt };
}

function normalizeUsername(value) {
  const username = String(value || '').trim();
  if (!/^[A-Za-z0-9_.-]{2,32}$/.test(username)) {
    throw new Error('Username must contain 2 to 32 letters, digits, dots, dashes, or underscores');
  }
  return username;
}

function requireAdmin(actor) {
  if (!actor || actor.role !== 'admin') throw new Error('Only an administrator can manage students');
}
