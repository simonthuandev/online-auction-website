import React from 'react';
import { Navigate, Outlet, useLocation, useSearchParams, Link } from 'react-router-dom';
import { useAppSelector } from '@/store';
import type { UserRole } from '@/contracts/api.generated';
import { getSafeRedirectUrl } from '@/lib/redirect';
import { getRoleLabel } from '@/components/common';
import { ShieldAlert, ArrowLeft } from 'lucide-react';

export interface ProtectedRouteProps {
  children?: React.ReactNode;
}

/**
 * Route guard requiring the user to be authenticated.
 * If not authenticated, redirects to /login?redirect=... and preserves location in state.
 */
export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const { isAuthenticated, isLoading } = useAppSelector((state) => state.auth);
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="h-9 w-9 animate-spin rounded-full border-4 border-hairline border-t-primary" />
      </div>
    );
  }

  if (!isAuthenticated) {
    const currentPath = `${location.pathname}${location.search || ''}`;
    const redirectParam = encodeURIComponent(currentPath);
    return <Navigate to={`/login?redirect=${redirectParam}`} state={{ from: location }} replace />;
  }

  return children ? <>{children}</> : <Outlet />;
};

export interface RoleRouteProps {
  allowedRoles: UserRole[];
  children?: React.ReactNode;
}

/**
 * Route guard requiring the user to have one of the specified roles (e.g. SELLER, ADMIN).
 * Shows a friendly 403 Forbidden screen if user lacks permissions.
 */
export const RoleRoute: React.FC<RoleRouteProps> = ({ allowedRoles, children }) => {
  const { user, isAuthenticated, isLoading } = useAppSelector((state) => state.auth);
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="h-9 w-9 animate-spin rounded-full border-4 border-hairline border-t-primary" />
      </div>
    );
  }

  if (!isAuthenticated) {
    const currentPath = `${location.pathname}${location.search || ''}`;
    const redirectParam = encodeURIComponent(currentPath);
    return <Navigate to={`/login?redirect=${redirectParam}`} state={{ from: location }} replace />;
  }

  const currentRole = user?.role;
  const hasPermission = currentRole && allowedRoles.includes(currentRole);

  if (!hasPermission) {
    const currentRoleLabel = getRoleLabel(currentRole);
    const requiredRoleLabels = allowedRoles.map((r) => getRoleLabel(r)).join(' hoặc ');

    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center px-4">
        <div className="w-full max-w-md bg-surface border border-hairline rounded-2xl shadow-sm p-8 text-center">
          <div className="mx-auto mb-4 w-12 h-12 rounded-xl bg-danger-soft border border-danger-border text-danger-strong flex items-center justify-center">
            <ShieldAlert className="h-6 w-6 stroke-[1.5]" />
          </div>
          <h1 className="text-xl font-bold tracking-[-0.02em] text-ink">
            Không có quyền truy cập (403)
          </h1>
          <p className="mt-2 text-sm text-muted leading-relaxed">
            Tài khoản của bạn ({currentRoleLabel}) không có quyền truy cập vào
            chức năng này. Yêu cầu vai trò:{' '}
            <span className="font-semibold text-ink">{requiredRoleLabels}</span>.
          </p>
          <div className="mt-6">
            <Link
              to="/"
              className="inline-flex items-center gap-2 h-11 px-5 rounded-lg bg-primary hover:bg-primary-hover text-white text-sm font-semibold transition-colors"
            >
              <ArrowLeft className="h-4 w-4 stroke-[1.5]" />
              <span>Quay về Trang chủ</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return children ? <>{children}</> : <Outlet />;
};

export interface AnonymousRouteProps {
  children?: React.ReactNode;
}

/**
 * Route guard for auth pages (Login, Register).
 * Redirects already authenticated users back to destination or home.
 */
export const AnonymousRoute: React.FC<AnonymousRouteProps> = ({ children }) => {
  const { isAuthenticated } = useAppSelector((state) => state.auth);
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const redirectParam = searchParams.get('redirect');
  const fromState = (location.state as { from?: Location })?.from?.pathname;
  const safeTarget = getSafeRedirectUrl(redirectParam || fromState, '/');

  if (isAuthenticated) {
    return <Navigate to={safeTarget} replace />;
  }

  return children ? <>{children}</> : <Outlet />;
};
