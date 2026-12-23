import { body, param } from 'express-validator';

export const idParam = param('id').isString().isLength({ min: 3, max: 64 }).withMessage('Invalid id');

/** Text field. required -> must be present and non-empty; otherwise optional (null/undefined skipped). */
export const str = (f, label = f, { required = true, max = 200 } = {}) => {
  const c = body(f);
  if (required) c.exists({ checkNull: true }).withMessage(`${label} is required`).bail();
  else c.optional({ nullable: true });
  c.isString().withMessage(`${label} must be text`).bail().trim();
  if (required) c.notEmpty().withMessage(`${label} is required`);
  return c.isLength({ max }).withMessage(`${label} is too long`);
};

export const num = (f, label = f, { min = 0, required = true } = {}) => {
  const c = body(f);
  if (required) c.exists({ checkNull: true }).withMessage(`${label} is required`).bail();
  else c.optional({ nullable: true });
  return c.isFloat({ min }).withMessage(`${label} must be a number ≥ ${min}`).toFloat();
};

export const oneOf = (f, values, label = f, { required = false } = {}) => {
  const c = body(f);
  if (required) c.exists().withMessage(`${label} is required`).bail();
  else c.optional({ nullable: true });
  return c.isIn(values).withMessage(`${label} must be one of: ${values.join(', ')}`);
};

export const email = (f = 'email', { required = false } = {}) => {
  const c = body(f);
  if (required) c.exists().withMessage('Email is required').bail();
  else c.optional({ values: 'falsy' });
  return c.isEmail().withMessage('Enter a valid email');
};
