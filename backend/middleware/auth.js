import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User, Business } from '../models/index.js';
import { AppError, forbidden } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { hasPermission, ROLES } from '../utils/permissions.js';

export const signToken = (user) => jwt.sign({ sub: user._id || user.id, role: user.role }, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN });

/** Verifies the Bearer token, loads the user and (for tenant users) checks business + account are active. */
export const protect = asyncHandler(async (req, _res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) throw new AppError('Authentication required. Please sign in.', 401, { code: 'UNAUTHENTICATED' });
  const payload = jwt.verify(token, env.JWT_SECRET); // throws -> 401 via error handler
  const user = await User.findById(payload.sub);
  if (!user) throw new AppError('This account no longer exists.', 401, { code: 'UNAUTHENTICATED' });
  if (user.status !== 'active') throw new AppError('This account is inactive. Contact your administrator.', 403, { code: 'ACCOUNT_INACTIVE' });
  if (user.passwordChangedAt && payload.iat * 1000 < user.passwordChangedAt.getTime() - 1000) {
    throw new AppError('Password was changed. Please sign in again.', 401, { code: 'UNAUTHENTICATED' });
  }
  if (user.businessId) {
    const biz = await Business.findById(user.businessId).select('status');
    if (!biz || biz.status !== 'active') throw new AppError('This business account is deactivated. Contact RetailPro support.', 403, { code: 'BUSINESS_INACTIVE' });
  }
  req.user = user;
  req.tenantId = user.businessId || null;
  next();
});

export const restrictTo = (...roles) => (req, _res, next) => (roles.includes(req.user.role) ? next() : next(forbidden()));

/** Requires at least one of the given permissions (super admin passes). */
export const requirePermission = (...perms) => (req, _res, next) => {
  if (req.user.role === ROLES.SUPER_ADMIN) return next(forbidden('Super admins cannot access business data. Sign in as a business user.'));
  return perms.some((p) => hasPermission(req.user, p)) ? next() : next(forbidden());
};

/** Routes that operate on tenant data need a business context. Data isolation is enforced by always filtering on req.tenantId. */
export const requireTenant = (req, _res, next) => (req.tenantId ? next() : next(new AppError('No business selected for this account', 403, { code: 'NO_TENANT' })));

export const superAdminOnly = restrictTo(ROLES.SUPER_ADMIN);
