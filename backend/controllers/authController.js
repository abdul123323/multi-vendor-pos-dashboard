import crypto from 'node:crypto';
import { User, Business } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, created } from '../utils/respond.js';
import { comparePassword, hashPassword, burnCompare, sha256 } from '../utils/password.js';
import { signToken } from '../middleware/auth.js';
import { env } from '../config/env.js';
import { registerBusiness } from '../services/businessService.js';
import { SystemSettings } from '../models/index.js';

const publicUser = (u) => { const o = u.toJSON(); delete o.password; return o; };

export const login = asyncHandler(async (req, res) => {
  const email = String(req.body.email).trim().toLowerCase();
  const user = await User.findOne({ email }).select('+password');
  const valid = user ? await comparePassword(req.body.password, user.password) : (await burnCompare(req.body.password), false);
  if (!valid) throw new AppError('Invalid email or password', 401, { code: 'INVALID_CREDENTIALS' });
  if (user.status !== 'active') throw new AppError('This account is inactive. Contact your administrator.', 403, { code: 'ACCOUNT_INACTIVE' });
  let business = null;
  if (user.businessId) {
    business = await Business.findById(user.businessId);
    if (!business || business.status !== 'active') throw new AppError('This business account is deactivated. Contact RetailPro support.', 403, { code: 'BUSINESS_INACTIVE' });
  }
  user.lastLoginAt = new Date();
  await user.save();
  ok(res, { user: publicUser(user), business, accessToken: signToken(user) });
});

/** Tokens are stateless JWTs, so logout is client-side token disposal; this endpoint exists for a uniform API and future blacklisting. */
export const logout = asyncHandler(async (_req, res) => ok(res, { message: 'Signed out' }));

export const me = asyncHandler(async (req, res) => ok(res, publicUser(req.user)));

/** Public self-registration (a new business + owner). Disabled unless enabled in System Settings. */
export const register = asyncHandler(async (req, res) => {
  const sys = await SystemSettings.findById('system').lean();
  if (!sys?.allowSelfRegistration) throw new AppError('Self-registration is disabled. Contact RetailPro support.', 403, { code: 'REGISTRATION_DISABLED' });
  const biz = await registerBusiness({
    name: req.body.businessName, type: req.body.businessType, email: req.body.email, phone: req.body.phone,
    currency: req.body.currency, owner: { name: req.body.name, email: req.body.email, password: req.body.password, phone: req.body.phone },
  });
  const user = await User.findOne({ email: String(req.body.email).toLowerCase() });
  created(res, { user: publicUser(user), business: biz, accessToken: signToken(user) });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const email = String(req.body.email).trim().toLowerCase();
  const user = await User.findOne({ email, status: 'active' });
  const message = `If an account exists for ${req.body.email}, a reset link has been sent.`; // same reply whether or not the account exists
  if (!user) return ok(res, { message });
  const raw = crypto.randomBytes(32).toString('hex');
  user.passwordResetToken = sha256(raw);
  user.passwordResetExpires = new Date(Date.now() + 30 * 60 * 1000);
  await user.save();
  const token = `${user._id}.${raw}`;
  const link = `${env.FRONTEND_URL}/reset-password?token=${token}`;
  // No mail server is wired up yet: log the link so a developer can use it. Plug an SMTP/email provider in here.
  console.log(`[auth] password reset link for ${email}: ${link}`);
  ok(res, { message, ...(env.EXPOSE_RESET_TOKEN ? { resetToken: token, resetLink: link } : {}) });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const [id, raw] = String(req.body.token || '').split('.');
  const user = id && raw ? await User.findById(id).select('+passwordResetToken +passwordResetExpires') : null;
  if (!user || !user.passwordResetToken || user.passwordResetExpires < new Date() || user.passwordResetToken !== sha256(raw)) {
    throw new AppError('Reset link is invalid or has expired', 400, { code: 'INVALID_RESET_TOKEN' });
  }
  user.password = await hashPassword(req.body.password);
  user.passwordChangedAt = new Date();
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  await user.save();
  ok(res, { message: 'Password has been reset. You can now sign in.' });
});

export const changePassword = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+password');
  if (!(await comparePassword(req.body.currentPassword, user.password))) {
    throw new AppError('Current password is incorrect', 422, { code: 'VALIDATION', fieldErrors: { currentPassword: 'Incorrect password' } });
  }
  user.password = await hashPassword(req.body.newPassword);
  user.passwordChangedAt = new Date();
  await user.save();
  // fresh token so this session survives the invalidation of older ones
  ok(res, { message: 'Password updated', accessToken: signToken(user) });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  ['name', 'phone', 'avatar'].forEach((k) => { if (req.body[k] !== undefined) user[k] = req.body[k]; });
  await user.save();
  ok(res, publicUser(user));
});
