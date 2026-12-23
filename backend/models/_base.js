import mongoose from 'mongoose';
import { idDefault } from '../utils/helpers.js';

const { Schema } = mongoose;
export const Mixed = Schema.Types.Mixed;

/** Strip internals and expose `_id` as `id` so the API matches the frontend contract. */
export function toJSONTransform(_doc, ret) {
  ret.id = ret._id;
  delete ret._id;
  delete ret.__v;
  delete ret.password;
  delete ret.passwordResetToken;
  delete ret.passwordResetExpires;
  return ret;
}

/**
 * Create a model with string ids (`<prefix>_<objectId>`), timestamps and clean JSON.
 * `minimize:false` keeps empty objects (e.g. product.stock = {}).
 */
export function defineModel(name, prefix, definition, { indexes = [], collection } = {}) {
  const schema = new Schema(
    { _id: { type: String, default: idDefault(prefix) }, ...definition },
    { timestamps: true, minimize: false, collection, toJSON: { transform: toJSONTransform }, toObject: { transform: toJSONTransform } },
  );
  indexes.forEach(([fields, opts]) => schema.index(fields, opts));
  return mongoose.models[name] || mongoose.model(name, schema);
}

export const tenant = { type: String, required: true, index: true, ref: 'Business' };
export const money = { type: Number, default: 0 };
