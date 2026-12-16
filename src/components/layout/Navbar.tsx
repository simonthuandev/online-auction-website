import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAppSelector } from '@/store';
import { performLogout } from '@/features/auth/services/performLogout';
import { NotificationBell } from '@/features/notifications/components/NotificationBell';
import { AppImage, getRoleLabel } from '@/components/common';
import {
  ChevronDown,
  Gavel,
  LogOut,
  Menu,
  Package,
  Receipt,
  Search,
  Store,
  User as UserIcon,
  X,
} from 'lucide-react';

export const Navbar: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated } = useAppSelector((state) => state.auth);

  const [searchQuery, setSearchQuery] = useState('');
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [sellerMenuOpen, setSellerMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const sellerMenuRef = useRef<HTMLDivElement>(null);

  const isSeller = user?.role === 'SELLER';
  const isAdmin = user?.role === 'ADMIN';
  const displayName = user?.name || user?.email || 'Người dùng';
  const roleLabel = getRoleLabel(user?.role);

  useEffect(() => {
    if (!userMenuOpen && !sellerMenuOpen) return;

    const handleMouseDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (userMenuRef.current && !userMenuRef.current.contains(target)) {
        setUserMenuOpen(false);
      }
      if (sellerMenuRef.current && !sellerMenuRef.current.contains(target)) {
        setSellerMenuOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setUserMenuOpen(false);
        setSellerMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [userMenuOpen, sellerMenuOpen]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (trimmed) {
      navigate(`/products?search=${encodeURIComponent(trimmed)}`);
      setMobileMenuOpen(false);
    }
  };

  const handleLogout = async () => {
    setUserMenuOpen(false);
    setMobileMenuOpen(false);
    await performLogout({ callApi: true });
  };

  const navLinkClass = (active: boolean) =>
    `whitespace-nowrap text-sm transition-colors ${
      active
        ? 'text-vermilion font-semibold'
        : 'text-ink font-medium hover:text-vermilion'
    }`;

  return (
    <header className="sticky top-0 z-50 h-16 bg-surface border-b border-hairline">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-full flex items-center justify-between gap-4 lg:gap-6 flex-nowrap">
        {/* Left & Center-Left: Brand Anchor + Search Input */}
        <div className="flex items-center gap-6 flex-nowrap min-w-0">
          <Link
            to="/"
            className="flex items-center whitespace-nowrap text-xl font-bold tracking-[-0.02em] text-ink shrink-0"
          >
            AuctionHub
            <span
              className="w-2 h-2 rounded-full bg-vermilion inline-block ml-1"
              aria-hidden="true"
            />
          </Link>

          <form onSubmit={handleSearch} className="hidden md:block">
            <label className="flex items-center gap-2 w-64 lg:w-72 xl:w-80 h-9 px-3 rounded-lg bg-canvas border border-hairline focus-within:border-ink transition-colors">
              <Search className="w-4 h-4 text-muted stroke-[1.5] shrink-0" />
              <input
                type="text"
                placeholder="Tìm kiếm phiên đấu giá, sản phẩm..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-transparent text-sm text-ink placeholder:text-muted outline-none"
              />
            </label>
          </form>
        </div>

        {/* Center-Right & Right: Canonical Links + Notification Bell + Account Pill */}
        <div className="flex items-center gap-4 lg:gap-6 flex-nowrap">
          <nav
            aria-label="Điều hướng chính"
            className="hidden lg:flex items-center gap-6 whitespace-nowrap"
          >
            <Link to="/" className={navLinkClass(location.pathname === '/')}>
              Khám phá
            </Link>
            <Link
              to="/auctions"
              className={navLinkClass(location.pathname.startsWith('/auctions'))}
            >
              Đấu giá
            </Link>
            <Link
              to="/products"
              className={navLinkClass(location.pathname.startsWith('/products'))}
            >
              Sản phẩm
            </Link>
            <Link
              to="/orders"
              className={navLinkClass(location.pathname.startsWith('/orders'))}
            >
              Đơn hàng
            </Link>
            {isSeller && (
              <div ref={sellerMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setSellerMenuOpen((prev) => !prev)}
                  aria-expanded={sellerMenuOpen}
                  aria-haspopup="menu"
                  className={`inline-flex items-center gap-1 ${navLinkClass(
                    location.pathname.startsWith('/seller')
                  )}`}
                >
                  <span>Kênh người bán</span>
                  <ChevronDown className="w-3.5 h-3.5 stroke-[1.5]" />
                </button>

                {sellerMenuOpen && (
                  <div
                    role="menu"
                    className="absolute left-0 mt-2 w-52 bg-surface border border-hairline rounded-lg py-1 text-sm z-50"
                  >
                    <Link
                      to="/seller/products"
                      role="menuitem"
                      onClick={() => setSellerMenuOpen(false)}
                      className={`flex items-center gap-2.5 px-3.5 py-2 hover:bg-canvas transition-colors ${
                        location.pathname.startsWith('/seller/products')
                          ? 'text-vermilion font-semibold'
                          : 'text-ink'
                      }`}
                    >
                      <Package className="w-4 h-4 text-muted stroke-[1.5]" />
                      <span>Sản phẩm của tôi</span>
                    </Link>
                    <Link
                      to="/seller/auctions"
                      role="menuitem"
                      onClick={() => setSellerMenuOpen(false)}
                      className={`flex items-center gap-2.5 px-3.5 py-2 hover:bg-canvas transition-colors ${
                        location.pathname.startsWith('/seller/auctions')
                          ? 'text-vermilion font-semibold'
                          : 'text-ink'
                      }`}
                    >
                      <Gavel className="w-4 h-4 text-muted stroke-[1.5]" />
                      <span>Phiên đấu giá của tôi</span>
                    </Link>
                  </div>
                )}
              </div>
            )}
            {isAdmin && (
              <Link
                to="/admin"
                className={navLinkClass(location.pathname.startsWith('/admin'))}
              >
                Quản trị
              </Link>
            )}
          </nav>

          <div className="flex items-center gap-1 flex-nowrap">
            <NotificationBell />

            <span
              className="w-px h-6 bg-hairline mx-1 hidden sm:inline-block"
              aria-hidden="true"
            />

            {isAuthenticated ? (
              <div ref={userMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setUserMenuOpen((prev) => !prev)}
                  aria-expanded={userMenuOpen}
                  aria-haspopup="menu"
                  className="flex items-center gap-2.5 py-1 px-2 rounded-md hover:bg-canvas transition-colors focus:outline-hidden"
                >
                  <AppImage
                    src={user?.avatarUrl}
                    alt={displayName}
                    variant="avatar"
                    fallbackText={displayName}
                    className="w-8 h-8 rounded-full object-cover border border-hairline shrink-0"
                  />
                  <span className="hidden sm:flex flex-col text-left leading-tight">
                    <span className="text-sm font-medium text-ink max-w-[140px] truncate">
                      {displayName}
                    </span>
                    <span className="text-[11px] text-muted">{roleLabel}</span>
                  </span>
                  <ChevronDown className="w-4 h-4 text-muted stroke-[1.5] hidden sm:block" />
                </button>

                {userMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-56 bg-surface border border-hairline rounded-lg py-1 text-sm z-50"
                  >
                    <Link
                      to="/profile"
                      role="menuitem"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2 text-ink hover:bg-canvas transition-colors"
                    >
                      <UserIcon className="w-4 h-4 text-muted stroke-[1.5]" />
                      <span>Hồ sơ cá nhân</span>
                    </Link>
                    <Link
                      to="/orders"
                      role="menuitem"
                      onClick={() => setUserMenuOpen(false)}
                      className="flex items-center gap-2.5 px-3.5 py-2 text-ink hover:bg-canvas transition-colors"
                    >
                      <Receipt className="w-4 h-4 text-muted stroke-[1.5]" />
                      <span>Đơn hàng của tôi</span>
                    </Link>
                    {isSeller && (
                      <Link
                        to="/seller/products"
                        role="menuitem"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3.5 py-2 text-ink hover:bg-canvas transition-colors"
                      >
                        <Store className="w-4 h-4 text-muted stroke-[1.5]" />
                        <span>Kênh người bán</span>
                      </Link>
                    )}

                    <div className="border-t border-hairline my-1" />

                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-3.5 py-2 text-vermilion hover:bg-canvas text-left transition-colors"
                    >
                      <LogOut className="w-4 h-4 stroke-[1.5]" />
                      <span>Đăng xuất</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="hidden sm:flex items-center gap-2 whitespace-nowrap">
                <Link
                  to="/login"
                  className="h-9 px-3 inline-flex items-center text-sm font-medium text-ink hover:text-vermilion transition-colors"
                >
                  Đăng nhập
                </Link>
                <Link
                  to="/register"
                  className="h-9 px-3.5 inline-flex items-center text-sm font-semibold bg-vermilion hover:bg-vermilion/90 text-white rounded-lg transition-colors"
                >
                  Đăng ký
                </Link>
              </div>
            )}

            {/* Mobile drawer trigger */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Đóng menu' : 'Mở menu'}
              aria-expanded={mobileMenuOpen}
              className="p-2 text-ink hover:bg-canvas rounded-md lg:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5 stroke-[1.5]" />
              ) : (
                <Menu className="h-5 w-5 stroke-[1.5]" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Dropdown Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-surface border-b border-hairline px-4 py-4 space-y-3">
          <form onSubmit={handleSearch}>
            <label className="flex items-center gap-2 w-full h-10 px-3 rounded-lg bg-canvas border border-hairline focus-within:border-ink">
              <Search className="w-4 h-4 text-muted stroke-[1.5] shrink-0" />
              <input
                type="text"
                placeholder="Tìm kiếm phiên đấu giá, sản phẩm..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-transparent text-sm text-ink placeholder:text-muted outline-none"
              />
            </label>
          </form>

          <nav className="flex flex-col space-y-1">
            <Link
              to="/"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2 text-sm font-medium text-ink hover:bg-canvas rounded-md"
            >
              Khám phá
            </Link>
            <Link
              to="/auctions"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2 text-sm font-medium text-ink hover:bg-canvas rounded-md"
            >
              Đấu giá
            </Link>
            <Link
              to="/products"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2 text-sm font-medium text-ink hover:bg-canvas rounded-md"
            >
              Sản phẩm
            </Link>
            <Link
              to="/orders"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2 text-sm font-medium text-ink hover:bg-canvas rounded-md"
            >
              Đơn hàng
            </Link>
            {isSeller && (
              <div className="pt-1 border-t border-hairline mt-1 space-y-1">
                <p className="px-3 pt-1 text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Kênh người bán
                </p>
                <Link
                  to="/seller/products"
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3 py-2 text-sm font-medium text-ink hover:bg-canvas rounded-md block"
                >
                  Sản phẩm của tôi
                </Link>
                <Link
                  to="/seller/auctions"
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-3 py-2 text-sm font-medium text-ink hover:bg-canvas rounded-md block"
                >
                  Phiên đấu giá của tôi
                </Link>
              </div>
            )}
            {isAdmin && (
              <Link
                to="/admin"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2 text-sm font-medium text-vermilion hover:bg-canvas rounded-md"
              >
                Quản trị
              </Link>
            )}
          </nav>

          {!isAuthenticated && (
            <div className="pt-3 border-t border-hairline flex gap-2">
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 h-10 inline-flex items-center justify-center text-sm font-medium text-ink border border-hairline rounded-lg hover:border-ink"
              >
                Đăng nhập
              </Link>
              <Link
                to="/register"
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 h-10 inline-flex items-center justify-center text-sm font-semibold bg-vermilion text-white rounded-lg"
              >
                Đăng ký
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
};
