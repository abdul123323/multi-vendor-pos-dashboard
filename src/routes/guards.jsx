import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuthStore, getUserPermissions } from '@/store/authStore';
import { ROLES } from '@/utils/constants';
import { ForbiddenPage } from '@/features/auth/StatusPages';

/** Where a user lands after login, based on role & permissions */
export function homePathFor(user) {
  if (!user) return '/login';
  if (user.role === ROLES.SUPER_ADMIN) return '/admin';
  const perms = getUserPermissions(user);
  if (perms.includes('dashboard.view')) return '/app';
  if (perms.includes('pos.use')) return '/pos';
  if (perms.includes('products.view')) return '/app/products';
  return '/app/profile';
}

/**
 * Protects nested routes.
 * - roles: allowed role list (e.g. ['super_admin'])
 * - area: 'business' requires a tenant user (not super admin)
 * - perm: required permission key
 */
export function ProtectedRoute({ roles, area, perm, children }) {
  const { isAuthenticated, user } = useAuthStore();
  const location = useLocation();
  if (!isAuthenticated || !user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (roles && !roles.includes(user.role)) return <Navigate to={homePathFor(user)} replace />;
  if (area === 'business' && user.role === ROLES.SUPER_ADMIN) return <Navigate to="/admin" replace />;
  if (perm) {
    const perms = getUserPermissions(user);
    if (!perms.includes('*') && !perms.includes(perm)) return <ForbiddenPage />;
  }
  return children || <Outlet />;
}

/** Element-level permission gate */
export function RequirePerm({ perm, children }) {
  return <ProtectedRoute perm={perm}>{children}</ProtectedRoute>;
}

export function GuestRoute() {
  const { isAuthenticated, user } = useAuthStore();
  if (isAuthenticated && user) return <Navigate to={homePathFor(user)} replace />;
  return <Outlet />;
}

export function HomeRedirect() {
  const user = useAuthStore((s) => s.user);
  return <Navigate to={homePathFor(user)} replace />;
}
