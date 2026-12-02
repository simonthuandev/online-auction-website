import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Clock, ShoppingBag } from 'lucide-react';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Placeholder page for VNPay return URL (/payments/vnpay/return).
 * In future sprints, forwards query params to GET /api/payments/vnpay/return
 * and refetches order/payment status from the backend.
 * Client MUST NEVER mark an order PAID based on URL query parameters alone.
 */
export const PaymentReturnPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const rawOrderId = searchParams.get('orderId')?.trim();
  const safeOrderId =
    rawOrderId && UUID_REGEX.test(rawOrderId) ? rawOrderId : undefined;

  return (
    <div className="max-w-lg mx-auto my-12 p-6 sm:p-8 bg-surface border border-hairline rounded-lg text-center space-y-5">
      <div className="inline-flex p-3.5 rounded-lg bg-stone border border-hairline text-ink">
        <Clock className="h-8 w-8 animate-pulse stroke-[1.5]" />
      </div>

      <div className="space-y-2">
        <h1 className="text-xl font-bold text-ink">
          Đang xử lý kết quả thanh toán…
        </h1>
        <p className="text-xs sm:text-sm text-muted leading-relaxed">
          Hệ thống đang chờ xác nhận giao dịch từ máy chủ. Trạng thái đơn hàng sẽ
          được cập nhật chính thức sau khi hệ thống đối soát xong.
        </p>
        {safeOrderId && (
          <p className="text-xs text-muted pt-1">
            Mã đơn hàng:{' '}
            <span className="num font-semibold text-ink">{safeOrderId}</span>
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        {safeOrderId && (
          <Link
            to={`/orders/${safeOrderId}`}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-ink text-white text-xs font-semibold hover:bg-ink/90 transition-colors"
          >
            <ShoppingBag className="h-4 w-4 stroke-[1.5]" />
            Kiểm tra chi tiết đơn hàng
          </Link>
        )}

        <Link
          to="/orders"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-hairline bg-surface text-ink text-xs font-medium hover:border-ink transition-colors"
        >
          <ArrowLeft className="h-4 w-4 stroke-[1.5]" />
          Về danh sách đơn hàng
        </Link>
      </div>
    </div>
  );
};
