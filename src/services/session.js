/**
 * Accessors for the current tenant context, used by mock services to scope
 * data to the signed-in user's business / branch. With a real backend the
 * tenant is normally derived server-side from the JWT, so these become
 * unnecessary (or are sent as headers, per the API documentation).
 */
import { useAuthStore } from '@/store/authStore';
import { AppError } from '@/api/errorHandler';

export const getSession = () => useAuthStore.getState();

export function getBusinessId() {
  const { user } = getSession();
  if (!user?.businessId) throw new AppError('No business selected for this account', { status: 403, code: 'NO_TENANT' });
  return user.businessId;
}

export const getActiveBranchId = () => getSession().activeBranchId;
export const getUserName = () => getSession().user?.name || 'System';
