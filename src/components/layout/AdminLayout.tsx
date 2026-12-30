import React from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useAppSelector } from '@/store';
import { useAdminFraudStats } from '@/features/ai/hooks/useAdminFraud';
import { performLogout } from '@/features/auth/services/performLogout';
import { getRoleLabel } from '@/components/common';
import {
  ArrowLeft,
  LogOut,
  Shield,
  ShieldAlert,
  Store,
  Tags,
  Truck,
  UserCog,
} from 'lucide-react';

/**
 * Dedicated Admin Console shell (no standard Navbar) with strictly 3 MVP modules per DESIGN.md section 9.
 */
export const AdminLayout: React.FC = () => {
  const location = useLocation();
  const { user } = useAppSelector((state) => state.auth);

  const isCategoriesActive =
    location.pathname === '/admin' ||
    location.pathname === '/admin/' ||
    location.pathname.startsWith('/admin/categories');
  const isCodActive = location.pathname.startsWith('/admin/cod');
  const isSellerAppsActive = location.pathname.startsWith(
    '/admin/seller-applications'
  );
  const isUsersActive = location.pathname.startsWith('/admin/users');
  const isFraudActive = location.pathname.startsWith('/admin/fraud');
  const { data: fraudStats } = useAdminFraudStats(true);
  const pendingFraudCount = fraudStats?.pending ?? 0;

  const navItemClass = (active: boolean) =>
    `flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm whitespace-nowrap transition-colors ${
      active
        ? 'bg-primary-container/70 text-primary font-bold'
        : 'text-ink hover:bg-surface-low font-medium'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      {/* Admin Topbar */}
      <header className="sticky top-0 z-50 h-[68px] bg-surface border-b border-hairline shadow-2xs">
        <div className="w-full h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              to="/admin"
              className="flex items-center whitespace-nowrap font-display text-xl sm:text-[22px] font-extrabold tracking-[-0.02em] text-ink"
            >
              AuctionHub
              <span
                className="w-2 h-2 rounded-full bg-primary inline-block ml-1"
                aria-hidden="true"
              />
            </Link>
            <span className="px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container text-xs font-bold whitespace-nowrap">
              Admin Console
            </span>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            <Link
              to="/"
              className="text-sm font-semibold text-muted hover:text-primary inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <ArrowLeft className="w-4 h-4 stroke-[1.75]" />
              <span className="hidden sm:inline">Về sàn đấu giá</span>
            </Link>

            <span
              className="w-px h-6 bg-hairline hidden sm:inline-block"
              aria-hidden="true"
            />

            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-primary text-white flex items-center justify-center shrink-0">
                <Shield className="w-4 h-4 stroke-[1.75]" />
              </div>
              <div className="hidden sm:flex flex-col leading-tight">
                <span className="text-sm font-semibold text-ink max-w-[140px] truncate">
                  {user?.name || 'Quản trị viên'}
                </span>
                <span className="text-xs text-primary font-bold">
                  {getRoleLabel(user?.role)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void performLogout({ callApi: true })}
              aria-label="Đăng xuất"
              className="h-10 px-3.5 rounded-xl border border-outline hover:border-danger-strong hover:text-danger-strong text-xs sm:text-sm font-semibold text-ink inline-flex items-center gap-1.5 transition-colors"
            >
              <LogOut className="w-4 h-4 stroke-[1.75]" />
              <span className="hidden md:inline">Đăng xuất</span>
            </button>
          </div>
        </div>
      </header>

      {/* Sidebar + Main Workspace */}
      <div className="flex-1 flex flex-col md:flex-row">
        <aside className="w-full md:w-[250px] shrink-0 bg-surface border-b md:border-b-0 md:border-r border-hairline p-4">
          <div className="text-xs font-bold uppercase tracking-wider text-subtle px-3.5 mb-2.5">
            Quản trị hệ thống
          </div>
          <nav
            aria-label="Menu quản trị"
            className="flex md:flex-col gap-1 overflow-x-auto no-scrollbar"
          >
            <Link
              to="/admin"
              className={navItemClass(isCategoriesActive)}
            >
              <Tags className="w-4 h-4 shrink-0 stroke-[1.5]" />
              <span>Quản lý danh mục</span>
            </Link>
            <Link
              to="/admin/cod"
              className={navItemClass(isCodActive)}
            >
              <Truck className="w-4 h-4 shrink-0 stroke-[1.5]" />
              <span>Giao hàng & Hoàn tất đơn</span>
            </Link>
            <Link
              to="/admin/seller-applications"
              className={navItemClass(isSellerAppsActive)}
            >
              <Store className="w-4 h-4 shrink-0 stroke-[1.5]" />
              <span>Duyệt Người bán</span>
            </Link>
            <Link
              to="/admin/users"
              className={navItemClass(isUsersActive)}
            >
              <UserCog className="w-4 h-4 shrink-0 stroke-[1.5]" />
              <span>Quản lý người dùng</span>
            </Link>
            <Link
              to="/admin/fraud"
              className={navItemClass(isFraudActive)}
            >
              <ShieldAlert className="w-4 h-4 shrink-0 stroke-[1.5]" />
              <span className="flex-1">Cảnh báo gian lận</span>
              {pendingFraudCount > 0 && (
                <span className="num px-1.5 py-0.5 rounded-full bg-danger-strong text-white text-[10px] font-bold leading-none">
                  {pendingFraudCount > 99 ? '99+' : pendingFraudCount}
                </span>
              )}
            </Link>
          </nav>
        </aside>

        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
          <div className="max-w-[1280px] mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
