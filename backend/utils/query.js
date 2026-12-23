import { escapeRegex } from './helpers.js';

/**
 * Optional pagination / search / sort for list endpoints.
 *  - no `limit`   -> returns every tenant record (capped at MAX_ALL), plain array
 *  - with `limit` -> { data, meta:{ page, limit, total, pages } }
 * Query: page, limit, search, sort (e.g. -createdAt), plus exact-match filters listed in `filters`.
 */
export const MAX_ALL = 5000;

export async function runList(Model, baseFilter, req, { searchFields = [], filters = [], defaultSort = '-createdAt' } = {}) {
  const q = req.query;
  const filter = { ...baseFilter };
  filters.forEach((f) => { if (q[f] !== undefined && q[f] !== '' && q[f] !== 'all') filter[f] = q[f]; });
  if (q.search && searchFields.length) {
    const rx = new RegExp(escapeRegex(String(q.search).slice(0, 80)), 'i');
    filter.$or = searchFields.map((f) => ({ [f]: rx }));
  }
  const sort = String(q.sort || defaultSort).split(',').filter(Boolean).join(' ').replace(/[^\w\s.-]/g, '');
  const limit = q.limit ? Math.min(Math.max(parseInt(q.limit, 10) || 20, 1), 200) : null;
  if (!limit) {
    const data = await Model.find(filter).sort(sort).limit(MAX_ALL).lean({ virtuals: false });
    return { data: data.map(toApi), meta: undefined };
  }
  const page = Math.max(parseInt(q.page, 10) || 1, 1);
  const [data, total] = await Promise.all([
    Model.find(filter).sort(sort).skip((page - 1) * limit).limit(limit).lean(),
    Model.countDocuments(filter),
  ]);
  return { data: data.map(toApi), meta: { page, limit, total, pages: Math.ceil(total / limit) || 1 } };
}

/** lean() documents bypass toJSON, so apply the same _id -> id mapping */
export function toApi(doc) {
  if (!doc) return doc;
  const { _id, __v, password, passwordResetToken, passwordResetExpires, ...rest } = doc;
  return { id: _id, ...rest };
}
