import React from 'react';
import { Link, Outlet } from 'react-router-dom';
import { ArrowLeft, Check } from 'lucide-react';

/**
 * Editorial 2-column Auth layout without Sticky Top Navbar per DESIGN.md section 4.
 */
export const AuthLayout: React.FC = () => {
  return (
    <div className="theme-legacy-warm min-h-screen grid lg:grid-cols-2 bg-canvas text-ink">
      {/* Left Editorial Panel */}
      <aside className="hidden lg:flex bg-ink text-white p-10 xl:p-14 flex-col justify-between gap-10">
        <div>
          <Link
            to="/"
            className="inline-flex items-center text-2xl font-bold tracking-[-0.02em] text-white"
          >
            AuctionHub
            <span
              className="w-2 h-2 rounded-full bg-vermilion inline-block ml-1"
              aria-hidden="true"
            />
          </Link>
        </div>

        <div className="max-w-lg space-y-6">
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-widest text-white/60">
              Nền tảng đấu giá trực tuyến
            </p>
            <h1 className="text-3xl xl:text-4xl font-bold tracking-[-0.02em] leading-tight">
              Đấu giá minh bạch theo thời gian thực.
            </h1>
            <p className="text-sm text-white/75 leading-relaxed">
              Theo dõi phiên đấu giá, đặt giá trực tiếp và quản lý đơn hàng tập
              trung trong một giao diện tinh gọn.
            </p>
          </div>

          <ul className="space-y-2.5 text-sm text-white/85">
            <li className="flex items-start gap-2.5">
              <Check className="w-4 h-4 text-vermilion shrink-0 mt-0.5 stroke-[1.5]" />
              <span>
                Cập nhật giá và đồng hồ đếm ngược trực tiếp theo từng giây.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <Check className="w-4 h-4 text-vermilion shrink-0 mt-0.5 stroke-[1.5]" />
              <span>
                Lịch sử trả giá công khai, rõ ràng cho mọi người tham gia.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <Check className="w-4 h-4 text-vermilion shrink-0 mt-0.5 stroke-[1.5]" />
              <span>Thanh toán khi nhận hàng (COD) đơn giản và minh bạch.</span>
            </li>
          </ul>
        </div>

        <div className="flex items-center justify-between text-xs text-white/50">
          <span>© 2026 AuctionHub.</span>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-white/75 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5 stroke-[1.5]" />
            <span>Về sàn đấu giá</span>
          </Link>
        </div>
      </aside>

      {/* Right Auth Form Column */}
      <div className="flex flex-col min-h-screen bg-canvas">
        <header className="lg:hidden h-14 px-4 bg-surface border-b border-hairline flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center text-lg font-bold tracking-[-0.02em] text-ink"
          >
            AuctionHub
            <span
              className="w-1.5 h-1.5 rounded-full bg-vermilion inline-block ml-1"
              aria-hidden="true"
            />
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink"
          >
            <ArrowLeft className="w-3.5 h-3.5 stroke-[1.5]" />
            <span>Về trang chủ</span>
          </Link>
        </header>

        <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
          <div className="w-full">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export default AuthLayout;
