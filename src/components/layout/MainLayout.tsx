import React from 'react';
import { Link, Outlet } from 'react-router-dom';
import { Navbar } from './Navbar';

export const MainLayout: React.FC = () => {
  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      <Navbar />

      <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 py-6 sm:py-8">
        <Outlet />
      </main>

      <footer className="border-t border-hairline bg-surface py-6 mt-auto">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-sm text-muted">
            <span className="font-bold tracking-[-0.02em] text-ink inline-flex items-center">
              AuctionHub
              <span
                className="w-1.5 h-1.5 rounded-full bg-vermilion inline-block ml-1"
                aria-hidden="true"
              />
            </span>
            <span className="text-xs text-muted">
              © 2026 AuctionHub. Nền tảng đấu giá trực tuyến.
            </span>
          </div>

          <div className="flex items-center gap-6 text-sm text-muted">
            <Link
              to="/auctions"
              className="hover:text-vermilion transition-colors"
            >
              Phiên đấu giá
            </Link>
            <Link
              to="/products"
              className="hover:text-vermilion transition-colors"
            >
              Sản phẩm
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default MainLayout;
