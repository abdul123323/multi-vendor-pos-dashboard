import { validationResult } from 'express-validator';
import { AppError } from '../utils/AppError.js';

/** Run after express-validator chains; turns failures into a 422 with per-field messages. */
export const validate = (req, _res, next) => {
  const result = validationResult(req);
  if (result.isEmpty()) return next();
  const fieldErrors = {};
  result.array({ onlyFirstError: true }).forEach((e) => { fieldErrors[e.path] = e.msg; });
  const first = Object.values(fieldErrors)[0];
  return next(new AppError(first || 'Validation failed', 422, { code: 'VALIDATION', fieldErrors }));
};
