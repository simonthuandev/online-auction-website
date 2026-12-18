import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Gavel } from 'lucide-react';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="min-h-[60vh] flex items-center justify-center py-12 px-4">
      <div className="w-full max-w-lg bg-surface border border-hairline rounded-2xl shadow-sm p-8 sm:p-10 text-center">
        <p className="num text-6xl font-bold text-primary tracking-tight">
          404
        </p>
        <h1 className="mt-3 text-2xl font-extrabold tracking-[-0.02em] text-ink">
          Không tìm thấy trang
        </h1>
        <p className="mt-2 text-sm sm:text-base text-muted leading-relaxed">
          Đường dẫn bạn truy cập không tồn tại, đã được di chuyển hoặc phiên đấu
          giá không còn khả dụng.
        </p>

        <div className="mt-6 pt-6 border-t border-hairline flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            to="/"
            className="w-full sm:w-auto h-11 px-5 rounded-lg bg-primary hover:bg-primary-hover text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
          >
            <ArrowLeft className="w-4 h-4 stroke-[1.5]" />
            <span>Về trang chủ</span>
          </Link>
          <Link
            to="/auctions"
            className="w-full sm:w-auto h-11 px-5 rounded-lg bg-surface border border-outline hover:border-primary text-ink text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Gavel className="w-4 h-4 stroke-[1.5]" />
            <span>Xem phiên đấu giá</span>
          </Link>
        </div>
      </div>
    </div>
  );
};
