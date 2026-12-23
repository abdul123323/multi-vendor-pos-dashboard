import { AppError } from '../utils/AppError.js';
import { env } from '../config/env.js';

export const notFoundHandler = (req, _res, next) => next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, { code: 'NOT_FOUND' }));

/** Centralised error handler: always responds { success:false, message, code, errors? } */
// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, _next) => {
  let status = err.status || 500;
  let message = err.message;
  let code = err.code || 'SERVER_ERROR';
  let fieldErrors = err.fieldErrors || null;

  if (err.name === 'ValidationError' && err.errors) {
    status = 422; code = 'VALIDATION'; message = 'Please correct the highlighted fields.';
    fieldErrors = Object.fromEntries(Object.entries(err.errors).map(([k, v]) => [k, v.message]));
  } else if (err.name === 'CastError') {
    status = 400; code = 'BAD_ID'; message = `Invalid value for ${err.path}`;
  } else if (err.code === 11000) {
    status = 422; code = 'DUPLICATE';
    const field = Object.keys(err.keyPattern || {}).filter((k) => k !== 'businessId').pop() || 'value';
    message = `${field.charAt(0).toUpperCase() + field.slice(1)} already exists`;
    fieldErrors = { [field]: 'Must be unique' };
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    status = 401; code = 'INVALID_TOKEN'; message = 'Your session has expired. Please sign in again.';
  } else if (err.type === 'entity.parse.failed') {
    status = 400; code = 'BAD_JSON'; message = 'Malformed JSON body';
  } else if (err.type === 'entity.too.large') {
    status = 413; code = 'TOO_LARGE'; message = 'Request body is too large';
  } else if (!err.isOperational) {
    // never leak internals
    if (status === 500) message = 'Server error. Please try again later.';
    console.error(`[error] ${req.method} ${req.originalUrl}`, err);
  }

  const body = { success: false, message, code };
  if (fieldErrors) body.errors = fieldErrors;
  if (!env.isProd && status === 500) body.stack = err.stack;
  res.status(status).json(body);
};
