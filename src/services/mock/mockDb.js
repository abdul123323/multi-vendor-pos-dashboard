/**
 * localStorage-backed mock database.
 *
 * - Collections are arrays of plain objects stored under `rp-db:<name>`.
 * - Data is seeded from src/mock-data on first load (or when SEED_VERSION changes).
 * - All access is synchronous internally; services wrap calls with `delay()`
 *   to simulate network latency so loading states are exercised.
 *
 * This file is only used while VITE_USE_MOCK=true. It can be deleted once
 * every service has a real API implementation.
 */
import { buildSeed, SEED_VERSION } from '@/mock-data';
import { API_CONFIG } from '@/api/config';
import { AppError } from '@/api/errorHandler';
import { uid, sleep } from '@/utils/helpers';

const PREFIX = 'rp-db:';
const VERSION_KEY = 'rp-db-version';
let cache = null;

function persist(name) {
  try {
    localStorage.setItem(PREFIX + name, JSON.stringify(cache[name]));
  } catch (e) {
    console.warn(`[mockDb] Could not persist "${name}" (storage quota?)`, e);
  }
}

function load() {
  if (cache) return cache;
  const version = Number(localStorage.getItem(VERSION_KEY));
  if (version !== SEED_VERSION) {
    reset();
    return cache;
  }
  cache = {};
  const seed = buildSeed(); // used only to know collection names / fill missing ones
  for (const name of Object.keys(seed)) {
    const raw = localStorage.getItem(PREFIX + name);
    try {
      cache[name] = raw ? JSON.parse(raw) : seed[name];
    } catch {
      cache[name] = seed[name];
    }
  }
  return cache;
}

export function reset() {
  Object.keys(localStorage)
    .filter((k) => k.startsWith(PREFIX))
    .forEach((k) => localStorage.removeItem(k));
  cache = buildSeed();
  Object.keys(cache).forEach(persist);
  localStorage.setItem(VERSION_KEY, String(SEED_VERSION));
}

export const delay = (ms = API_CONFIG.mockDelay) => sleep(ms);

const clone = (v) => (v === undefined ? v : structuredClone(v));

export const db = {
  all(name) {
    return clone(load()[name] || []);
  },
  where(name, predicate) {
    return clone((load()[name] || []).filter(predicate));
  },
  find(name, id) {
    return clone((load()[name] || []).find((r) => r.id === id));
  },
  findOrFail(name, id, label = 'Record') {
    const rec = this.find(name, id);
    if (!rec) throw new AppError(`${label} not found`, { status: 404, code: 'NOT_FOUND' });
    return rec;
  },
  insert(name, data, prefix) {
    const c = load();
    const now = new Date().toISOString();
    const rec = { id: data.id || uid(prefix || name.slice(0, 3)), createdAt: now, updatedAt: now, ...data };
    c[name] = [rec, ...(c[name] || [])];
    persist(name);
    return clone(rec);
  },
  update(name, id, patch) {
    const c = load();
    const idx = (c[name] || []).findIndex((r) => r.id === id);
    if (idx === -1) throw new AppError('Record not found', { status: 404, code: 'NOT_FOUND' });
    const next = typeof patch === 'function' ? patch(clone(c[name][idx])) : { ...c[name][idx], ...patch };
    c[name][idx] = { ...next, id, updatedAt: new Date().toISOString() };
    persist(name);
    return clone(c[name][idx]);
  },
  upsert(name, rec) {
    const c = load();
    const idx = (c[name] || []).findIndex((r) => r.id === rec.id);
    if (idx === -1) return this.insert(name, rec);
    return this.update(name, rec.id, rec);
  },
  remove(name, id) {
    const c = load();
    c[name] = (c[name] || []).filter((r) => r.id !== id);
    persist(name);
    return true;
  },
  removeWhere(name, predicate) {
    const c = load();
    c[name] = (c[name] || []).filter((r) => !predicate(r));
    persist(name);
  },
  /** Mutate several collections atomically-ish and persist them */
  transaction(names, fn) {
    const c = load();
    const draft = Object.fromEntries(names.map((n) => [n, clone(c[n] || [])]));
    const result = fn(draft);
    names.forEach((n) => {
      c[n] = draft[n];
      persist(n);
    });
    return clone(result);
  },
};
