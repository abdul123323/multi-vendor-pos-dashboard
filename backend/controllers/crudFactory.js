import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, created } from '../utils/respond.js';
import { AppError, notFound } from '../utils/AppError.js';
import { pick } from '../utils/helpers.js';
import { runList, toApi } from '../utils/query.js';

/**
 * Standard tenant-scoped CRUD. Every query is filtered by req.tenantId, so a
 * business can never read or change another business's records. `fields` is a
 * whitelist: clients cannot set businessId, _id, balances, etc.
 *
 * hooks: beforeCreate(data, req), afterCreate(doc, req), beforeUpdate(doc, data, req), beforeRemove(doc, req)
 */
export function crud(Model, { label, fields, createExtra = [], searchFields = [], filters = [], unique = [], defaultSort = '-createdAt', createDefaults = {}, beforeCreate, afterCreate, beforeUpdate, beforeRemove } = {}) {
  const scope = (req) => ({ businessId: req.tenantId });

  async function assertUnique(req, data, excludeId) {
    for (const field of unique) {
      if (!data[field]) continue;
      const clash = await Model.findOne({ ...scope(req), _id: { $ne: excludeId || null }, [field]: data[field] }, '_id').collation({ locale: 'en', strength: 2 });
      if (clash) throw new AppError(`${label} with this ${field} already exists`, 422, { code: 'DUPLICATE', fieldErrors: { [field]: 'Must be unique' } });
    }
  }
  const load = async (req, id) => {
    const doc = await Model.findOne({ _id: id, ...scope(req) });
    if (!doc) throw notFound(label);
    return doc;
  };

  return {
    list: asyncHandler(async (req, res) => {
      const { data, meta } = await runList(Model, scope(req), req, { searchFields, filters, defaultSort });
      ok(res, data, 200, meta);
    }),
    get: asyncHandler(async (req, res) => ok(res, (await load(req, req.params.id)).toJSON())),
    create: asyncHandler(async (req, res) => {
      const data = { ...createDefaults, ...pick(req.body, [...fields, ...createExtra]) };
      await assertUnique(req, data);
      if (beforeCreate) await beforeCreate(data, req);
      const doc = await Model.create({ ...data, businessId: req.tenantId });
      if (afterCreate) await afterCreate(doc, req);
      created(res, doc.toJSON());
    }),
    update: asyncHandler(async (req, res) => {
      const doc = await load(req, req.params.id);
      const data = pick(req.body, fields);
      await assertUnique(req, data, doc._id);
      if (beforeUpdate) await beforeUpdate(doc, data, req);
      doc.set(data);
      await doc.save();
      ok(res, doc.toJSON());
    }),
    remove: asyncHandler(async (req, res) => {
      const doc = await load(req, req.params.id);
      if (beforeRemove) await beforeRemove(doc, req);
      await doc.deleteOne();
      ok(res, { id: doc._id });
    }),
    bulkRemove: asyncHandler(async (req, res) => {
      const ids = Array.isArray(req.body.ids) ? req.body.ids.slice(0, 500) : [];
      for (const id of ids) {
        const doc = await load(req, id);
        if (beforeRemove) await beforeRemove(doc, req);
        await doc.deleteOne();
      }
      ok(res, { ids });
    }),
    bulkUpdate: asyncHandler(async (req, res) => {
      const ids = Array.isArray(req.body.ids) ? req.body.ids.slice(0, 500) : [];
      const patch = pick(req.body.patch, fields);
      await Model.updateMany({ _id: { $in: ids }, ...scope(req) }, { $set: patch }, { runValidators: true });
      const docs = await Model.find({ _id: { $in: ids }, ...scope(req) });
      ok(res, docs.map((d) => d.toJSON()));
    }),
    load,
    scope,
    toApi,
  };
}

/** Mount the standard routes on a router with per-action middleware */
export function mountCrud(router, ctl, { read = [], write = [], validators = {} } = {}) {
  router.post('/bulk-delete', ...write, ctl.bulkRemove);
  router.post('/bulk-update', ...write, ctl.bulkUpdate);
  router.get('/', ...read, ctl.list);
  router.get('/:id', ...read, ctl.get);
  router.post('/', ...write, ...(validators.create || []), ctl.create);
  router.put('/:id', ...write, ...(validators.update || validators.create || []), ctl.update);
  router.delete('/:id', ...write, ctl.remove);
  return router;
}
