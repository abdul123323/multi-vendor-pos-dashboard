import { API_CONFIG } from '@/api/config';
import { AppError } from '@/api/errorHandler';
import { realAuthService } from './realApi';
import { db, delay } from './mock/mockDb';
import { getSession } from './session';

/** Strip sensitive fields before data reaches the UI */
export const sanitizeUser = ({ password, ...rest }) => rest;

const mockToken = (user) => `mock.${btoa(JSON.stringify({ sub: user.id, role: user.role, iat: Date.now() }))}.signature`;

const mock = {
  /** @returns {{ user, business, accessToken }} */
  async login({ email, password }) {
    await delay(500);
    const user = db.where('users', (u) => u.email.toLowerCase() === String(email).trim().toLowerCase())[0];
    if (!user || user.password !== password) throw new AppError('Invalid email or password', { status: 401, code: 'INVALID_CREDENTIALS' });
    if (user.status !== 'active') throw new AppError('This account is inactive. Contact your administrator.', { status: 403 });
    let business = null;
    if (user.businessId) {
      business = db.find('businesses', user.businessId);
      if (!business || business.status !== 'active') {
        throw new AppError('This business account is deactivated. Contact RetailPro support.', { status: 403, code: 'BUSINESS_INACTIVE' });
      }
    }
    db.update('users', user.id, { lastLoginAt: new Date().toISOString() });
    return { user: sanitizeUser(user), business, accessToken: mockToken(user) };
  },

  async logout() {
    await delay(100);
    return true;
  },

  async me() {
    await delay();
    const { user } = getSession();
    if (!user) throw new AppError('Not authenticated', { status: 401 });
    return sanitizeUser(db.findOrFail('users', user.id, 'User'));
  },

  async forgotPassword({ email }) {
    await delay(700);
    // Mirror typical API behaviour: do not reveal whether the email exists.
    return { message: `If an account exists for ${email}, a reset link has been sent.` };
  },

  async resetPassword({ token, password }) {
    await delay(600);
    if (!token) throw new AppError('Reset link is invalid or has expired', { status: 400 });
    // In mock mode the token is the email address (see ForgotPassword demo link)
    const user = db.where('users', (u) => u.email === token)[0];
    if (user) db.update('users', user.id, { password });
    return { message: 'Password has been reset. You can now sign in.' };
  },

  async changePassword({ currentPassword, newPassword }) {
    await delay(500);
    const { user } = getSession();
    const rec = db.findOrFail('users', user.id, 'User');
    if (rec.password !== currentPassword) throw new AppError('Current password is incorrect', { status: 422, fieldErrors: { currentPassword: 'Incorrect password' } });
    db.update('users', user.id, { password: newPassword });
    return { message: 'Password updated' };
  },

  async updateProfile(data) {
    await delay(400);
    const { user } = getSession();
    const { name, phone, avatar } = data;
    return sanitizeUser(db.update('users', user.id, { name, phone, avatar }));
  },
};

export const authService = API_CONFIG.useMock ? mock : realAuthService;
