import React from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useAppSelector } from '@/store';
import { performLogout } from '@/features/auth/services/performLogout';
import { getRoleLabel } from '@/components/common';
import {
  ArrowLeft,
  Banknote,
  LogOut,
  Shield,
  Tags,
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
  const isUsersActive = location.pathname.startsWith('/admin/users');

  const navItemClass = (active: boolean) =>
    `flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm whitespace-nowrap transition-colors ${
      active
        ? 'bg-stone text-vermilion font-semibold'
        : 'text-ink hover:bg-canvas font-medium'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      {/* Admin Topbar */}
      <header className="sticky top-0 z-50 h-16 bg-surface border-b border-hairline">
        <div className="w-full h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link
              to="/admin"
              className="flex items-center whitespace-nowrap text-xl font-bold tracking-[-0.02em] text-ink"
            >
              AuctionHub
              <span
                className="w-2 h-2 rounded-full bg-vermilion inline-block ml-1"
                aria-hidden="true"
              />
            </Link>
            <span className="px-2 py-0.5 rounded bg-stone border border-hairline text-xs font-semibold text-muted whitespace-nowrap">
              Admin Console
            </span>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            <Link
              to="/"
              className="text-sm font-medium text-muted hover:text-ink inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <ArrowLeft className="w-4 h-4 stroke-[1.5]" />
              <span className="hidden sm:inline">Về sàn đấu giá</span>
            </Link>

            <span
              className="w-px h-6 bg-hairline hidden sm:inline-block"
              aria-hidden="true"
            />

            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-ink text-white flex items-center justify-center shrink-0">
                <Shield className="w-4 h-4 stroke-[1.5]" />
              </div>
              <div className="hidden sm:flex flex-col leading-tight">
                <span className="text-sm font-medium text-ink max-w-[140px] truncate">
                  {user?.name || 'Quản trị viên'}
                </span>
                <span className="text-[11px] text-vermilion font-semibold">
                  {getRoleLabel(user?.role)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void performLogout({ callApi: true })}
              aria-label="Đăng xuất"
              className="h-9 px-2.5 rounded-lg border border-hairline hover:border-ink text-xs font-medium text-ink inline-flex items-center gap-1.5 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5 stroke-[1.5]" />
              <span className="hidden md:inline">Đăng xuất</span>
            </button>
          </div>
        </div>
      </header>

      {/* Sidebar + Main Workspace */}
      <div className="flex-1 flex flex-col md:flex-row">
        <aside className="w-full md:w-[240px] shrink-0 bg-surface border-b md:border-b-0 md:border-r border-hairline p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-muted px-3 mb-2">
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
              <Banknote className="w-4 h-4 shrink-0 stroke-[1.5]" />
              <span>Xác nhận thu tiền COD</span>
            </Link>
            <Link
              to="/admin/users"
              className={navItemClass(isUsersActive)}
            >
              <UserCog className="w-4 h-4 shrink-0 stroke-[1.5]" />
              <span>Phân quyền người dùng</span>
            </Link>
          </nav>
        </aside>

        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
          <div className="max-w-[1080px] mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export default AdminLayout;
