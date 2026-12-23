import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as c from '../controllers/authController.js';
import * as v from '../validators/auth.js';

const limiter = rateLimit({ windowMs: 15 * 60 * 1000, max: env.AUTH_RATE_LIMIT_MAX, standardHeaders: true, legacyHeaders: false, message: { success: false, code: 'RATE_LIMIT', message: 'Too many attempts. Please try again in a few minutes.' }, skip: () => env.NODE_ENV === 'test' });

const r = Router();
r.post('/login', limiter, v.loginRules, validate, c.login);
r.post('/register', limiter, v.registerRules, validate, c.register);
r.post('/forgot-password', limiter, v.forgotRules, validate, c.forgotPassword);
r.post('/reset-password', limiter, v.resetRules, validate, c.resetPassword);
r.post('/logout', protect, c.logout);
r.get('/me', protect, c.me);
r.put('/profile', protect, v.profileRules, validate, c.updateProfile);
r.post('/change-password', protect, v.changePasswordRules, validate, c.changePassword);
export default r;
