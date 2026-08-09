import path from 'node:path';
import { readJson, updateJson } from '../storage/json-store.js';

const EMPTY = { version: 1, students: {} };

export class QuotaStore {
  constructor(rootDir, options = {}) {
    this.file = path.join(rootDir, 'data', 'student-quotas.json');
    this.timezone = options.timezone || 'Asia/Shanghai';
  }

  async createStudent(username, limits) {
    const key = normalizeUsername(username);
    return updateJson(this.file, EMPTY, store => {
      normalizeStore(store);
      if (store.students[key]) throw quotaError('STUDENT_QUOTA_EXISTS', 'Student quota already exists');
      store.students[key] = freshRecord(limits, periodKeys(new Date(), this.timezone));
      return summarize(key, store.students[key], new Date(), this.timezone);
    });
  }

  async deleteStudent(username) {
    const key = normalizeUsername(username);
    return updateJson(this.file, EMPTY, store => {
      const record = requireRecord(store, key);
      if (Object.keys(record.reservations).length) throw quotaError('STUDENT_QUOTA_ACTIVE', 'Student has active reservations');
      delete store.students[key];
      return true;
    });
  }

  async updateLimits(username, limits) {
    const key = normalizeUsername(username);
    return updateJson(this.file, EMPTY, store => {
      const record = requireRecord(store, key);
      record.limits = normalizeLimits(limits);
      return summarize(key, record, new Date(), this.timezone);
    });
  }

  async grantTemporary(username, amount) {
    const key = normalizeUsername(username);
    const value = integer(amount, 'temporary quota', 0, 1_000_000);
    return updateJson(this.file, EMPTY, store => {
      const record = requireRecord(store, key);
      record.temporary.remaining += value;
      return summarize(key, record, new Date(), this.timezone);
    });
  }

  async reserve(username, jobId, now = new Date()) {
    const key = normalizeUsername(username);
    const id = normalizeJobId(jobId);
    return updateJson(this.file, EMPTY, store => {
      const existing = findReservation(store, id);
      if (existing) return summarize(existing.username, existing.record, now, this.timezone);
      const record = requireRecord(store, key);
      refresh(record, now, this.timezone);
      if (record.temporary.remaining > 0) {
        record.temporary.remaining -= 1;
        record.reservations[id] = { kind: 'temporary' };
      } else {
        const dailyRemaining = record.limits.daily - record.daily.used - record.daily.reserved;
        const weeklyRemaining = record.limits.weekly - record.weekly.used - record.weekly.reserved;
        if (dailyRemaining <= 0 || weeklyRemaining <= 0) {
          throw quotaError('STUDENT_QUOTA_EXHAUSTED', 'Student record-fix quota is exhausted');
        }
        record.daily.reserved += 1;
        record.weekly.reserved += 1;
        record.reservations[id] = { kind: 'periodic', dailyKey: record.daily.key, weeklyKey: record.weekly.key };
      }
      return summarize(key, record, now, this.timezone);
    });
  }

  async settle(jobId, status, now = new Date()) {
    const id = normalizeJobId(jobId);
    if (!['succeeded', 'failed'].includes(status)) throw quotaError('INVALID_QUOTA_STATUS', 'Invalid quota settlement status');
    return updateJson(this.file, EMPTY, store => {
      const found = findReservation(store, id);
      if (!found) return lastSummaryForJob(store, id, now, this.timezone);
      const { username, record, reservation } = found;
      refresh(record, now, this.timezone);
      if (reservation.kind === 'temporary') {
        if (status === 'failed') record.temporary.remaining += 1;
      } else {
        if (record.daily.key === reservation.dailyKey) {
          record.daily.reserved = Math.max(0, record.daily.reserved - 1);
          if (status === 'succeeded') record.daily.used += 1;
        }
        if (record.weekly.key === reservation.weeklyKey) {
          record.weekly.reserved = Math.max(0, record.weekly.reserved - 1);
          if (status === 'succeeded') record.weekly.used += 1;
        }
      }
      delete record.reservations[id];
      record.settled[id] = { status, at: now.toISOString() };
      pruneSettled(record);
      return summarize(username, record, now, this.timezone);
    });
  }

  async get(username, now = new Date()) {
    const key = normalizeUsername(username);
    return updateJson(this.file, EMPTY, store => {
      const record = requireRecord(store, key);
      refresh(record, now, this.timezone);
      return summarize(key, record, now, this.timezone);
    });
  }

  async list(now = new Date()) {
    const store = normalizeStore(await readJson(this.file, EMPTY));
    return Object.entries(store.students).map(([username, record]) => {
      refresh(record, now, this.timezone);
      return summarize(username, record, now, this.timezone);
    });
  }
}

function freshRecord(limits, keys) {
  return {
    limits: normalizeLimits(limits),
    daily: { key: keys.daily, used: 0, reserved: 0 },
    weekly: { key: keys.weekly, used: 0, reserved: 0 },
    temporary: { remaining: 0 },
    reservations: {},
    settled: {},
  };
}

function normalizeStore(store) {
  if (!store.students || typeof store.students !== 'object') store.students = {};
  return store;
}

function requireRecord(store, username) {
  normalizeStore(store);
  const record = store.students[username];
  if (!record) throw quotaError('STUDENT_QUOTA_NOT_FOUND', 'Student quota not found', 404);
  record.reservations ||= {};
  record.settled ||= {};
  record.temporary ||= { remaining: 0 };
  return record;
}

function findReservation(store, jobId) {
  normalizeStore(store);
  for (const [username, record] of Object.entries(store.students)) {
    if (record.reservations?.[jobId]) return { username, record, reservation: record.reservations[jobId] };
  }
  return null;
}

function lastSummaryForJob(store, jobId, now, timezone) {
  normalizeStore(store);
  for (const [username, record] of Object.entries(store.students)) {
    if (record.settled?.[jobId]) return summarize(username, record, now, timezone);
  }
  throw quotaError('QUOTA_RESERVATION_NOT_FOUND', 'Quota reservation not found', 404);
}

function refresh(record, now, timezone) {
  const keys = periodKeys(now, timezone);
  if (record.daily.key !== keys.daily) record.daily = { key: keys.daily, used: 0, reserved: 0 };
  if (record.weekly.key !== keys.weekly) record.weekly = { key: keys.weekly, used: 0, reserved: 0 };
}

function summarize(username, record, now, timezone) {
  refresh(record, now, timezone);
  return {
    username,
    temporary: { remaining: record.temporary.remaining },
    daily: { ...record.daily, limit: record.limits.daily, remaining: Math.max(0, record.limits.daily - record.daily.used - record.daily.reserved) },
    weekly: { ...record.weekly, limit: record.limits.weekly, remaining: Math.max(0, record.limits.weekly - record.weekly.used - record.weekly.reserved) },
  };
}

function periodKeys(now, timezone) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short',
  }).formatToParts(now).filter(part => part.type !== 'literal').map(part => [part.type, part.value]));
  const daily = `${parts.year}-${parts.month}-${parts.day}`;
  const weekday = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(parts.weekday);
  const localNoonUtc = new Date(`${daily}T12:00:00Z`);
  localNoonUtc.setUTCDate(localNoonUtc.getUTCDate() - Math.max(0, weekday));
  return { daily, weekly: localNoonUtc.toISOString().slice(0, 10) };
}

function normalizeLimits(limits = {}) {
  return { daily: integer(limits.daily, 'daily quota', 0, 1_000_000), weekly: integer(limits.weekly, 'weekly quota', 0, 1_000_000) };
}

function integer(value, label, min, max) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < min || number > max) throw quotaError('INVALID_QUOTA', `Invalid ${label}`);
  return number;
}

function normalizeUsername(value) {
  const username = String(value || '').trim().toLowerCase();
  if (!/^[a-z0-9_.-]{2,32}$/.test(username)) throw quotaError('INVALID_USERNAME', 'Invalid username');
  return username;
}

function normalizeJobId(value) {
  const id = String(value || '').trim();
  if (!/^[A-Za-z0-9_-]{3,100}$/.test(id)) throw quotaError('INVALID_JOB_ID', 'Invalid job id');
  return id;
}

function pruneSettled(record) {
  const entries = Object.entries(record.settled);
  if (entries.length <= 500) return;
  entries.sort((a, b) => String(b[1].at).localeCompare(String(a[1].at)));
  record.settled = Object.fromEntries(entries.slice(0, 500));
}

function quotaError(code, message, status = 400) {
  const error = new Error(message);
  error.code = code;
  error.status = status;
  return error;
}
