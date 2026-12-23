import mongoose from 'mongoose';
import { dbState } from '../config/db.js';

/**
 * Runs a multi-step write as one unit.
 *  - Replica set / Atlas: a real MongoDB transaction (all-or-nothing).
 *  - Standalone mongod: no transactions exist, so every write registers a
 *    compensating action via `uow.onRollback()`; if the unit fails, those are
 *    replayed in reverse order. Individual stock updates are always atomic
 *    ($inc with a guard) so stock can never go negative either way.
 *
 * Pass `uow.opts` to every Mongoose write/read that must be inside the unit.
 */
export class UnitOfWork {
  constructor(session = null) {
    this.session = session;
    this.undo = [];
  }
  get opts() {
    return this.session ? { session: this.session } : {};
  }
  onRollback(fn) {
    if (!this.session) this.undo.push(fn);
  }
  async rollback() {
    for (const fn of this.undo.reverse()) {
      try { await fn(); } catch (e) { console.error('[uow] compensation failed', e.message); }
    }
    this.undo = [];
  }
}

export async function runUnit(fn) {
  if (dbState.supportsTransactions) {
    const session = await mongoose.startSession();
    try {
      let result;
      await session.withTransaction(async () => {
        result = await fn(new UnitOfWork(session));
      });
      return result;
    } finally {
      await session.endSession();
    }
  }
  const uow = new UnitOfWork(null);
  try {
    return await fn(uow);
  } catch (e) {
    await uow.rollback();
    throw e;
  }
}

/**
 * Optimistic-concurrency update: applies `set` only if the document has not been
 * modified since it was read (__v unchanged). Used for read-modify-write on documents
 * with embedded line items (sales returns, purchase receiving, payments).
 */
export async function casUpdate(Model, doc, set, uow, label = 'Record') {
  const res = await Model.updateOne({ _id: doc._id, __v: doc.__v }, { $set: set, $inc: { __v: 1 } }, uow.opts);
  if (!res.matchedCount) {
    const { AppError } = await import('./AppError.js');
    throw new AppError(`${label} was changed by someone else. Reload and try again.`, 409, { code: 'CONFLICT' });
  }
  const before = {};
  Object.keys(set).forEach((k) => { before[k] = doc[k]; });
  uow.onRollback(() => Model.updateOne({ _id: doc._id }, { $set: before, $inc: { __v: 1 } }));
}
