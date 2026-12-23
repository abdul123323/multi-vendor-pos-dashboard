import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { ROLE_PERMISSIONS, ROLES } from '@/utils/constants';

export const getUserPermissions = (user) => {
  if (!user) return [];
  if (user.role === ROLES.SUPER_ADMIN) return ['*'];
  return Array.isArray(user.permissions) ? user.permissions : ROLE_PERMISSIONS[user.role] || [];
};

export const useAuthStore = create(
  persist(
    (set, get) => ({
      user: null,
      business: null,
      activeBranchId: null,
      isAuthenticated: false,

      setSession: ({ user, business, accessToken }) =>
        set({
          user,
          business: business || null,
          isAuthenticated: true,
          accessToken,
          activeBranchId: user.branchId || null,
        }),
      updateUser: (patch) => set({ user: { ...get().user, ...patch } }),
      setBusiness: (business) => set({ business }),
      setActiveBranch: (activeBranchId) => set({ activeBranchId }),
      logout: () => set({ user: null, business: null, isAuthenticated: false, accessToken: null, activeBranchId: null }),

      can: (perm) => {
        const perms = getUserPermissions(get().user);
        return perms.includes('*') || perms.includes(perm);
      },
    }),
    { name: 'rp-auth', partialize: (s) => ({ user: s.user, business: s.business, activeBranchId: s.activeBranchId, isAuthenticated: s.isAuthenticated, accessToken: s.accessToken }) },
  ),
);

/** Hook form: returns a boolean for a permission key (re-renders on user change) */
export const usePermission = (perm) =>
  useAuthStore((s) => {
    const perms = getUserPermissions(s.user);
    return perms.includes('*') || perms.includes(perm);
  });
