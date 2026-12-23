import { db, delay } from './mockDb';
import { getBusinessId } from '../session';
import { AppError } from '@/api/errorHandler';

/**
 * Builds a standard CRUD service backed by the mock DB.
 * Records are scoped to the current business when `scoped` is true.
 *
 * Every method returns a Promise so the signature matches a future
 * Axios-based implementation exactly.
 */
export function createMockCrud(collection, { scoped = true, prefix, label = 'Record', unique = [], beforeRemove } = {}) {
  const scope = (r) => !scoped || r.businessId === getBusinessId();

  const checkUnique = (data, excludeId) => {
    for (const field of unique) {
      if (!data[field]) continue;
      const clash = db.where(collection, (r) => scope(r) && r.id !== excludeId && String(r[field]).toLowerCase() === String(data[field]).toLowerCase());
      if (clash.length) {
        throw new AppError(`${label} with this ${field} already exists`, { status: 422, code: 'DUPLICATE', fieldErrors: { [field]: 'Must be unique' } });
      }
    }
  };

  return {
    async list() {
      await delay();
      return db.where(collection, scope);
    },
    async get(id) {
      await delay();
      const rec = db.findOrFail(collection, id, label);
      if (!scope(rec)) throw new AppError(`${label} not found`, { status: 404 });
      return rec;
    },
    async create(data) {
      await delay();
      checkUnique(data);
      return db.insert(collection, scoped ? { ...data, businessId: getBusinessId() } : data, prefix);
    },
    async update(id, data) {
      await delay();
      checkUnique(data, id);
      return db.update(collection, id, data);
    },
    async remove(id) {
      await delay();
      if (beforeRemove) beforeRemove(id);
      db.remove(collection, id);
      return { id };
    },
    async bulkRemove(ids) {
      await delay();
      ids.forEach((id) => {
        if (beforeRemove) beforeRemove(id);
        db.remove(collection, id);
      });
      return { ids };
    },
    async bulkUpdate(ids, patch) {
      await delay();
      return ids.map((id) => db.update(collection, id, patch));
    },
  };
}
