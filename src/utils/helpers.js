import clsx from 'clsx';
import { format, parseISO, isValid } from 'date-fns';

export const cn = (...args) => clsx(...args);

export const uid = (prefix = 'id') =>
  `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

export const CURRENCIES = {
  USD: { symbol: '$', locale: 'en-US' },
  EUR: { symbol: '€', locale: 'de-DE' },
  GBP: { symbol: '£', locale: 'en-GB' },
  PKR: { symbol: 'Rs', locale: 'en-PK' },
  INR: { symbol: '₹', locale: 'en-IN' },
  AED: { symbol: 'AED', locale: 'en-AE' },
  SAR: { symbol: 'SAR', locale: 'en-SA' },
};

export function formatMoney(value, currency = 'USD') {
  const n = Number(value) || 0;
  try {
    return new Intl.NumberFormat(CURRENCIES[currency]?.locale || 'en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(n);
  } catch {
    return `${currency} ${n.toFixed(2)}`;
  }
}

export const formatNumber = (v, digits = 0) =>
  new Intl.NumberFormat('en-US', { maximumFractionDigits: digits }).format(Number(v) || 0);

export function formatDate(value, pattern = 'dd MMM yyyy') {
  if (!value) return '—';
  const d = typeof value === 'string' ? parseISO(value) : new Date(value);
  return isValid(d) ? format(d, pattern) : '—';
}

export const formatDateTime = (v) => formatDate(v, 'dd MMM yyyy, hh:mm a');

export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export const sum = (arr, fn = (x) => x) => arr.reduce((acc, x) => acc + (Number(fn(x)) || 0), 0);

export const titleCase = (s = '') =>
  String(s)
    .replace(/[_-]+/g, ' ')
    .replace(/\w\S*/g, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase());

export const initials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

/** Download an array of objects as CSV. columns: [{ key, label, value?(row) }] */
export function exportToCsv(filename, rows, columns) {
  const escape = (v) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = columns.map((c) => escape(c.label)).join(',');
  const body = rows
    .map((r) => columns.map((c) => escape(c.value ? c.value(r) : r[c.key])).join(','))
    .join('\n');
  const blob = new Blob([`${header}\n${body}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** Read a File into a data URL (used for logo / product image upload UI) */
export const fileToDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

/** Generic client-side list processing: search, filters, sort, paginate */
export function processList(items, { search = '', searchKeys = [], filters = {}, sortBy, sortDir = 'asc', page = 1, pageSize = 10 } = {}) {
  let out = items;
  const q = search.trim().toLowerCase();
  if (q) {
    out = out.filter((it) => searchKeys.some((k) => String(getPath(it, k) ?? '').toLowerCase().includes(q)));
  }
  Object.entries(filters).forEach(([k, v]) => {
    if (v === '' || v === undefined || v === null || v === 'all') return;
    out = out.filter((it) => String(getPath(it, k)) === String(v));
  });
  if (sortBy) {
    out = [...out].sort((a, b) => {
      const av = getPath(a, sortBy);
      const bv = getPath(b, sortBy);
      if (av === bv) return 0;
      if (av === undefined || av === null) return 1;
      if (bv === undefined || bv === null) return -1;
      const r = typeof av === 'number' && typeof bv === 'number' ? av - bv : String(av).localeCompare(String(bv), undefined, { numeric: true });
      return sortDir === 'asc' ? r : -r;
    });
  }
  const total = out.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  return { rows: out.slice((safePage - 1) * pageSize, safePage * pageSize), total, totalPages, page: safePage, all: out };
}

export function getPath(obj, path) {
  if (!path) return undefined;
  return String(path)
    .split('.')
    .reduce((o, k) => (o === undefined || o === null ? undefined : o[k]), obj);
}

/** Deterministic pseudo-random generator for seeding mock data */
export function seededRandom(seed = 42) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
