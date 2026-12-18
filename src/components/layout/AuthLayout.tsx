import React from 'react';
import { Link, Outlet } from 'react-router-dom';
import { Activity, ArrowLeft, CreditCard, Gavel, History } from 'lucide-react';

/**
 * 2-column Auction Trust Auth layout without Sticky Top Navbar per DESIGN.md section 4.
 */
export const AuthLayout: React.FC = () => {
  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-surface text-ink">
      {/* Left Brand & Value Panel (Dark Navy) */}
      <aside className="hidden lg:flex relative overflow-hidden bg-gradient-to-br from-[#0F172A] via-[#13203A] to-[#0B172A] text-white p-10 xl:p-14 flex-col justify-between gap-10">
        {/* Subtle Ambient Glows */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 -right-24 w-96 h-96 rounded-full bg-primary/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-28 -left-24 w-96 h-96 rounded-full bg-emerald/10 blur-3xl"
        />

        {/* Brand Anchor */}
        <div className="relative z-10">
          <Link to="/" className="inline-flex items-center gap-3 group">
            <span className="w-10 h-10 rounded-xl bg-primary flex items-center justify-center shadow-sm group-hover:bg-primary-hover transition-colors">
              <Gavel className="w-5 h-5 text-white stroke-[2]" />
            </span>
            <div className="flex flex-col leading-tight">
              <span className="font-display text-2xl font-extrabold tracking-[-0.02em] text-white">
                AuctionHub
              </span>
              <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">
                Nền tảng đấu giá trực tuyến
              </span>
            </div>
          </Link>
        </div>

        {/* Hero Copy & 3 Authentic Feature Cards */}
        <div className="relative z-10 max-w-lg space-y-7">
          <div className="space-y-3.5">
            <h1 className="font-display text-3xl xl:text-4xl font-extrabold tracking-[-0.02em] leading-[1.2] text-white">
              Đấu giá minh bạch theo thời gian thực.
            </h1>
            <p className="text-base text-slate-300 leading-relaxed">
              Theo dõi phiên đấu giá, đặt giá trực tiếp và quản lý đơn hàng tập
              trung trong một giao diện tinh gọn.
            </p>
          </div>

          <div className="space-y-3">
            <div className="rounded-2xl bg-white/[0.06] border border-white/10 p-4 flex items-start gap-3.5">
              <span className="w-10 h-10 rounded-xl bg-primary/20 text-blue-300 flex items-center justify-center shrink-0 mt-0.5">
                <Activity className="w-5 h-5 stroke-[1.75]" />
              </span>
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-white">
                  Cập nhật theo thời gian thực
                </p>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Cập nhật giá và đồng hồ đếm ngược trực tiếp theo từng giây.
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-white/[0.06] border border-white/10 p-4 flex items-start gap-3.5">
              <span className="w-10 h-10 rounded-xl bg-emerald/20 text-emerald-300 flex items-center justify-center shrink-0 mt-0.5">
                <History className="w-5 h-5 stroke-[1.75]" />
              </span>
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-white">
                  Lịch sử trả giá công khai
                </p>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Lịch sử trả giá công khai, rõ ràng cho mọi người tham gia.
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-white/[0.06] border border-white/10 p-4 flex items-start gap-3.5">
              <span className="w-10 h-10 rounded-xl bg-sky-500/20 text-sky-300 flex items-center justify-center shrink-0 mt-0.5">
                <CreditCard className="w-5 h-5 stroke-[1.75]" />
              </span>
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-white">
                  Thanh toán linh hoạt &amp; minh bạch
                </p>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Hỗ trợ thanh toán trực tuyến VNPay và thanh toán khi nhận hàng
                  (COD).
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Left Footer */}
        <div className="relative z-10 flex items-center justify-between text-xs sm:text-sm text-slate-400">
          <span>© 2026 AuctionHub.</span>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white font-medium transition-colors"
          >
            <ArrowLeft className="w-4 h-4 stroke-[1.75]" />
            <span>Về sàn đấu giá</span>
          </Link>
        </div>
      </aside>

      {/* Right Auth Form Column */}
      <div className="flex flex-col min-h-screen bg-surface">
        <header className="lg:hidden h-16 px-4 bg-surface border-b border-hairline flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center font-display text-xl font-extrabold tracking-[-0.02em] text-ink"
          >
            AuctionHub
            <span
              className="w-2 h-2 rounded-full bg-primary inline-block ml-1"
              aria-hidden="true"
            />
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-muted hover:text-primary transition-colors"
          >
            <ArrowLeft className="w-4 h-4 stroke-[1.75]" />
            <span>Về trang chủ</span>
          </Link>
        </header>

        <main className="flex-1 flex items-center justify-center px-5 py-8 sm:p-10">
          <div className="w-full">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};

export default AuthLayout;
