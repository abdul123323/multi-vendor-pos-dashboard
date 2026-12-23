import { body } from 'express-validator';
import { env } from '../config/env.js';

const password = (field = 'password') => body(field).isString().withMessage('Password is required').isLength({ min: env.PASSWORD_MIN_LENGTH, max: 128 }).withMessage(`Password must be at least ${env.PASSWORD_MIN_LENGTH} characters`);

export const loginRules = [body('email').isEmail().withMessage('Enter a valid email'), body('password').isString().notEmpty().withMessage('Password is required')];
export const registerRules = [
  body('businessName').trim().notEmpty().withMessage('Business name is required'),
  body('businessType').isIn(['electronics', 'grocery', 'appliances', 'general']).withMessage('Invalid business type'),
  body('name').trim().notEmpty().withMessage('Name is required'),
  body('email').isEmail().withMessage('Enter a valid email'),
  password(),
];
export const forgotRules = [body('email').isEmail().withMessage('Enter a valid email')];
export const resetRules = [body('token').isString().notEmpty().withMessage('Reset token is required'), password()];
export const changePasswordRules = [body('currentPassword').isString().notEmpty().withMessage('Current password is required'), password('newPassword')];
export const profileRules = [
  body('name').optional().trim().notEmpty().withMessage('Name cannot be empty'),
  body('phone').optional().isString().isLength({ max: 40 }),
  body('avatar').optional().isString().isLength({ max: 2_000_000 }).withMessage('Avatar image is too large'),
];
