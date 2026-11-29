import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Clock, ShoppingBag } from 'lucide-react';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Placeholder page for VNPay return URL (/payments/vnpay/return).
 * In D9, this page will forward query params to GET /api/payments/vnpay/return
 * and refetch order/payment status from the backend.
 * Client MUST NEVER mark an order PAID based on URL query parameters alone.
 */
export const PaymentReturnPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const rawOrderId = searchParams.get('orderId')?.trim();
  const safeOrderId =
    rawOrderId && UUID_REGEX.test(rawOrderId) ? rawOrderId : undefined;

  return (
    <div className="max-w-lg mx-auto my-12 p-6 sm:p-8 bg-white border border-slate-200 rounded-2xl shadow-xs text-center space-y-5">
      <div className="inline-flex p-3.5 rounded-2xl bg-indigo-50 text-indigo-600">
        <Clock className="h-9 w-9 animate-pulse" />
      </div>

      <div className="space-y-2">
        <h1 className="text-xl font-bold text-slate-900">
          Đang xử lý kết quả thanh toán…
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
          Hệ thống đang chờ xác nhận giao dịch từ máy chủ. Trạng thái đơn hàng sẽ
          được cập nhật chính thức sau khi hệ thống đối soát xong.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        {safeOrderId && (
          <Link
            to={`/orders/${safeOrderId}`}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 transition shadow-xs"
          >
            <ShoppingBag className="h-4 w-4" />
            Kiểm tra chi tiết đơn hàng
          </Link>
        )}

        <Link
          to="/orders"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 transition"
        >
          <ArrowLeft className="h-4 w-4" />
          Về danh sách đơn hàng
        </Link>
      </div>
    </div>
  );
};

