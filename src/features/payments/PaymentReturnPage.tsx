import React, { useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { paymentApi } from '@/api/payment.api';
import { orderApi } from '@/api/order.api';
import type { Order } from '@/contracts/api.generated';
import { ErrorState, StatusBadge } from '@/components/common';
import { ORDER_QUERY_KEYS } from '@/features/orders/hooks/useOrders';
import { formatOrderAmount } from '@/features/orders/utils/orderHelpers';
import {
  classifyVnpayReturnResponse,
  clearVnpayPendingOrderId,
  extractOrderIdFromVnpayQuery,
  extractVnpayQueryParams,
  isOrderSettledStatus,
  shouldContinueReturnOrderPoll,
} from './utils/paymentHelpers';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldAlert,
  ShoppingBag,
  XCircle,
} from 'lucide-react';

/**
 * VNPay Sandbox Return Page (/payments/vnpay/return).
 * - Forwards vnp_* query params to read-only GET /api/payments/vnpay/return.
 * - Client MUST NEVER mark an order PAID solely from Return URL params.
 * - Polls GET /api/orders/{orderId} (every 3s, up to 10 times) & receives Socket PAYMENT_SUCCESS until IPN confirms PAID.
 */
export const PaymentReturnPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const vnpQuery = useMemo(
    () => extractVnpayQueryParams(searchParams),
    [searchParams]
  );
  const vnpQueryKey = useMemo(
    () => JSON.stringify(Object.entries(vnpQuery).sort()),
    [vnpQuery]
  );
  const hasVnpParams = Object.keys(vnpQuery).length > 0;
  const orderId = useMemo(
    () => extractOrderIdFromVnpayQuery(searchParams),
    [searchParams]
  );

  const {
    data: verifyResult,
    isLoading: isVerifying,
    isError: isVerifyError,
    error: verifyError,
    refetch: refetchVerify,
  } = useQuery({
    queryKey: ['payments', 'vnpay', 'return', vnpQueryKey],
    queryFn: () => paymentApi.verifyVnpayReturn(vnpQuery),
    enabled: hasVnpParams,
    retry: false,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
  });

  const classified = useMemo(
    () => (verifyResult ? classifyVnpayReturnResponse(verifyResult) : null),
    [verifyResult]
  );
  const isSignatureVerified = classified?.kind === 'verified_signature';

  const {
    data: order,
    isFetching: isFetchingOrder,
    isError: isOrderError,
    error: orderError,
    refetch: refetchOrder,
  } = useQuery<Order, Error>({
    queryKey: ORDER_QUERY_KEYS.detail(orderId ?? ''),
    queryFn: () => {
      if (!orderId) throw new Error('Mã đơn hàng không hợp lệ');
      return orderApi.getOrder(orderId);
    },
    enabled: Boolean(orderId) && isSignatureVerified,
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      const pollCount = Math.max(0, query.state.dataUpdateCount - 1);
      return shouldContinueReturnOrderPoll({
        isSignatureVerified,
        orderStatus: status,
        pollCount,
        maxPolls: 10,
      })
        ? 3000
        : false;
    },
  });

  const isOrderPaid = isOrderSettledStatus(order?.status);

  useEffect(() => {
    if (isOrderPaid || classified?.kind === 'failed') {
      clearVnpayPendingOrderId();
    }
    if (isOrderPaid && orderId) {
      void queryClient.invalidateQueries({ queryKey: ORDER_QUERY_KEYS.all });
      void queryClient.invalidateQueries({
        queryKey: ORDER_QUERY_KEYS.payment(orderId),
      });
    }
  }, [isOrderPaid, classified?.kind, orderId, queryClient]);

  if (!hasVnpParams) {
    return (
      <div className="max-w-lg mx-auto my-12 p-6 sm:p-8 bg-surface border border-hairline rounded-lg text-center space-y-5">
        <div className="inline-flex p-3.5 rounded-lg bg-amber/10 border border-amber/25 text-amber">
          <AlertTriangle className="h-8 w-8 stroke-[1.5]" />
        </div>
        <div className="space-y-2">
          <h1 className="text-xl font-bold text-ink">
            Thiếu thông tin phản hồi từ VNPay
          </h1>
          <p className="text-xs sm:text-sm text-muted leading-relaxed">
            Không tìm thấy tham số giao dịch VNPay trên đường dẫn hiện tại. Vui
            lòng kiểm tra lại trạng thái trong mục Đơn hàng.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          {orderId && (
            <Link
              to={`/orders/${orderId}`}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-ink text-white text-xs font-semibold hover:bg-ink/90 transition-colors"
            >
              <ShoppingBag className="h-4 w-4 stroke-[1.5]" />
              <span>Kiểm tra đơn hàng</span>
            </Link>
          )}
          <Link
            to="/orders"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-hairline bg-surface text-ink text-xs font-medium hover:border-ink transition-colors"
          >
            <ArrowLeft className="h-4 w-4 stroke-[1.5]" />
            <span>Về danh sách đơn hàng</span>
          </Link>
        </div>
      </div>
    );
  }

  // 1. Verifying VNPay signature
  if (isVerifying) {
    return (
      <div
        className="max-w-lg mx-auto my-12 p-6 sm:p-8 bg-surface border border-hairline rounded-lg text-center space-y-5"
        role="status"
        aria-label="Đang xác minh chữ ký VNPay"
      >
        <div className="inline-flex p-3.5 rounded-lg bg-stone border border-hairline text-ink">
          <RefreshCw className="h-8 w-8 animate-spin stroke-[1.5]" />
        </div>
        <div className="space-y-2">
          <h1 className="text-xl font-bold text-ink">
            Đang xác minh chữ ký VNPay...
          </h1>
          <p className="text-xs sm:text-sm text-muted leading-relaxed">
            Hệ thống đang gửi tham số giao dịch tới máy chủ để kiểm tra tính
            toàn vẹn chữ ký từ cổng thanh toán VNPay.
          </p>
          {orderId && (
            <p className="text-xs text-muted pt-1">
              Mã đơn hàng:{' '}
              <span className="num font-semibold text-ink">{orderId}</span>
            </p>
          )}
        </div>
      </div>
    );
  }

  if (isVerifyError || !classified) {
    return (
      <div className="max-w-lg mx-auto my-12 space-y-4">
        <ErrorState
          title="Không thể xác minh kết quả VNPay"
          error={verifyError}
          onRetry={() => void refetchVerify()}
        />
        <div className="flex flex-wrap justify-center gap-3">
          {orderId && (
            <Link
              to={`/orders/${orderId}`}
              className="h-9 px-4 rounded-lg bg-ink text-white text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-ink/90 transition-colors"
            >
              <ShoppingBag className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>Xem đơn hàng</span>
            </Link>
          )}
          <Link
            to="/orders"
            className="h-9 px-4 rounded-lg border border-hairline bg-surface hover:border-ink text-xs font-medium text-ink inline-flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>Về danh sách đơn hàng</span>
          </Link>
        </div>
      </div>
    );
  }

  // 2. Signature invalid (97) or VNPay not configured (99)
  if (
    classified.kind === 'invalid_signature' ||
    classified.kind === 'not_configured'
  ) {
    return (
      <div
        className="max-w-lg mx-auto my-12 p-6 sm:p-8 bg-surface border border-vermilion/40 rounded-lg text-center space-y-5"
        role="alert"
      >
        <div className="inline-flex p-3.5 rounded-lg bg-vermilion/10 border border-vermilion/25 text-vermilion">
          <ShieldAlert className="h-8 w-8 stroke-[1.5]" />
        </div>

        <div className="space-y-2">
          <span className="num inline-block px-2.5 py-0.5 rounded bg-vermilion/10 border border-vermilion/25 text-[11px] font-semibold text-vermilion">
            Mã phản hồi: {classified.rspCode}
          </span>
          <h1 className="text-xl font-bold text-ink">{classified.title}</h1>
          <p className="text-xs sm:text-sm text-muted leading-relaxed">
            {classified.message}
          </p>
          {orderId && (
            <p className="text-xs text-muted pt-1">
              Mã đơn hàng:{' '}
              <span className="num font-semibold text-ink">{orderId}</span>
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          {orderId && (
            <Link
              to={`/orders/${orderId}`}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-ink text-white text-xs font-semibold hover:bg-ink/90 transition-colors"
            >
              <ShoppingBag className="h-4 w-4 stroke-[1.5]" />
              <span>Kiểm tra đơn hàng</span>
            </Link>
          )}
          <Link
            to="/orders"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-hairline bg-surface text-ink text-xs font-medium hover:border-ink transition-colors"
          >
            <ArrowLeft className="h-4 w-4 stroke-[1.5]" />
            <span>Về danh sách đơn hàng</span>
          </Link>
        </div>
      </div>
    );
  }

  // 3. Payment failed or cancelled by customer (RspCode !== '00', e.g., '24')
  if (classified.kind === 'failed') {
    return (
      <div
        className="max-w-lg mx-auto my-12 p-6 sm:p-8 bg-surface border border-hairline rounded-lg text-center space-y-5"
        role="alert"
      >
        <div className="inline-flex p-3.5 rounded-lg bg-vermilion/10 border border-vermilion/25 text-vermilion">
          <XCircle className="h-8 w-8 stroke-[1.5]" />
        </div>

        <div className="space-y-2">
          <span className="num inline-block px-2.5 py-0.5 rounded bg-stone border border-hairline text-[11px] font-semibold text-ink">
            Mã VNPay: {classified.rspCode}
          </span>
          <h1 className="text-xl font-bold text-ink">{classified.title}</h1>
          <p className="text-xs sm:text-sm text-muted leading-relaxed">
            {classified.message}
          </p>
          {orderId && (
            <p className="text-xs text-muted pt-1">
              Mã đơn hàng:{' '}
              <span className="num font-semibold text-ink">{orderId}</span>
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          {orderId && (
            <Link
              to={`/orders/${orderId}`}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-vermilion text-white text-xs font-semibold hover:bg-vermilion/90 transition-colors"
            >
              <ShoppingBag className="h-4 w-4 stroke-[1.5]" />
              <span>Quay lại đơn hàng để thanh toán lại</span>
            </Link>
          )}
          <Link
            to="/orders"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-hairline bg-surface text-ink text-xs font-medium hover:border-ink transition-colors"
          >
            <ArrowLeft className="h-4 w-4 stroke-[1.5]" />
            <span>Về danh sách đơn hàng</span>
          </Link>
        </div>
      </div>
    );
  }

  // 4. Signature verified (RspCode === '00'):
  // Only show PAID when server order status has settled (PAID / COMPLETED) via IPN.
  if (isOrderPaid && order) {
    return (
      <div
        className="max-w-lg mx-auto my-12 p-6 sm:p-8 bg-surface border border-emerald/40 rounded-lg text-center space-y-5"
        role="status"
      >
        <div className="inline-flex p-3.5 rounded-lg bg-emerald/10 border border-emerald/25 text-emerald">
          <CheckCircle2 className="h-8 w-8 stroke-[1.5]" />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-center gap-2 flex-wrap">
            <StatusBadge domain="order" status={order.status} size="sm" />
            <span className="num px-2.5 py-0.5 rounded bg-emerald/10 border border-emerald/25 text-[11px] font-semibold text-emerald">
              Mã VNPay: 00
            </span>
          </div>
          <h1 className="text-xl font-bold text-ink">Thanh toán thành công</h1>
          <p className="text-xs sm:text-sm text-muted leading-relaxed">
            Hệ thống đã ghi nhận thanh toán VNPay cho đơn hàng của bạn.
          </p>
        </div>

        <div className="rounded-lg border border-hairline bg-canvas p-4 text-left space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted">Mã đơn hàng</span>
            <span className="num font-semibold text-ink">{order.id}</span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted">Sản phẩm</span>
            <span className="font-medium text-ink truncate max-w-[240px]">
              {order.productTitle ?? 'Đơn hàng đấu giá'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-muted">Số tiền đã thanh toán</span>
            <span className="num font-bold text-emerald">
              {formatOrderAmount(order.totalAmount)}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <Link
            to={`/orders/${order.id}`}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald text-white text-xs font-semibold hover:bg-emerald/90 transition-colors"
          >
            <ShoppingBag className="h-4 w-4 stroke-[1.5]" />
            <span>Xem chi tiết đơn hàng</span>
          </Link>
          <Link
            to="/orders"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-hairline bg-surface text-ink text-xs font-medium hover:border-ink transition-colors"
          >
            <ArrowLeft className="h-4 w-4 stroke-[1.5]" />
            <span>Về danh sách đơn hàng</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      className="max-w-lg mx-auto my-12 p-6 sm:p-8 bg-surface border border-amber/40 rounded-lg text-center space-y-5"
      role="status"
    >
      <div className="inline-flex p-3.5 rounded-lg bg-amber/10 border border-amber/25 text-amber">
        <Clock className="h-8 w-8 stroke-[1.5]" />
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-center gap-2 flex-wrap">
          {order?.status && (
            <StatusBadge domain="order" status={order.status} size="sm" />
          )}
          <span className="num px-2.5 py-0.5 rounded bg-emerald/10 border border-emerald/25 text-[11px] font-semibold text-emerald">
            Chữ ký VNPay hợp lệ (00)
          </span>
        </div>

        <h1 className="text-xl font-bold text-ink">
          Đã xác nhận giao dịch từ VNPay — Đang chờ hệ thống ghi nhận IPN
        </h1>

        <p className="text-xs sm:text-sm text-muted leading-relaxed">
          Chữ ký phản hồi từ VNPay đã được xác minh hợp lệ. Trạng thái đơn hàng
          sẽ tự động chuyển sang <strong>Đã thanh toán</strong> ngay sau khi
          máy chủ nhận xác nhận IPN từ VNPay.
        </p>

        {orderId && (
          <p className="text-xs text-muted pt-1">
            Mã đơn hàng:{' '}
            <span className="num font-semibold text-ink">{orderId}</span>
            {order?.totalAmount && (
              <>
                {' '}
                · Số tiền:{' '}
                <span className="num font-semibold text-ink">
                  {formatOrderAmount(order.totalAmount)}
                </span>
              </>
            )}
          </p>
        )}

        {isOrderError && orderError && (
          <p className="text-xs text-vermilion pt-1">{orderError.message}</p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        {orderId && (
          <button
            type="button"
            onClick={() => void refetchOrder()}
            disabled={isFetchingOrder}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-ink text-white text-xs font-semibold hover:bg-ink/90 disabled:opacity-60 transition-colors"
          >
            <RefreshCw
              className={`h-4 w-4 stroke-[1.5] ${isFetchingOrder ? 'animate-spin' : ''}`}
            />
            <span>Kiểm tra lại trạng thái</span>
          </button>
        )}

        {orderId && (
          <Link
            to={`/orders/${orderId}`}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-hairline bg-surface text-ink text-xs font-semibold hover:border-ink transition-colors"
          >
            <ShoppingBag className="h-4 w-4 stroke-[1.5]" />
            <span>Xem chi tiết đơn hàng</span>
          </Link>
        )}

        <Link
          to="/orders"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-hairline bg-surface text-ink text-xs font-medium hover:border-ink transition-colors"
        >
          <ArrowLeft className="h-4 w-4 stroke-[1.5]" />
          <span>Về danh sách đơn hàng</span>
        </Link>
      </div>
    </div>
  );
};
