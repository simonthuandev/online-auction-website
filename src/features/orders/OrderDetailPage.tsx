import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import type { Order, Payment } from '@/contracts/api.generated';
import { useAppSelector } from '@/store';
import { formatLocalTime } from '@/lib/time';
import { AppImage, ErrorState, Skeleton } from '@/components/common';
import { PaymentPanel } from '@/features/payments/PaymentPanel';
import { OrderStatusBadge } from './components/OrderStatusBadge';
import { OrderRoleTag } from './components/OrderRoleTag';
import { useOrder, useOrderPayment } from './hooks/useOrders';
import {
  formatOrderAmount,
  getOrderErrorStatusCode,
  getOrderRole,
  shouldShowPaymentPanel,
} from './utils/orderHelpers';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  FileQuestion,
  Gavel,
  Package,
  RefreshCw,
  XCircle,
} from 'lucide-react';

export interface OrderDetailPageProps {
  /**
   * Slot reserved for WEB-PAY-01 (PaymentPanel).
   * Rendered only when current user is the Buyer and order status is PENDING_PAYMENT.
   */
  renderPaymentSlot?: (order: Order) => React.ReactNode;
}

export const OrderDetailPage: React.FC<OrderDetailPageProps> = ({
  renderPaymentSlot,
}) => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAppSelector((state) => state.auth);

  const {
    data: order,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useOrder(id);

  const isPaidOrCompleted =
    order?.status === 'PAID' || order?.status === 'COMPLETED';

  // Optional payment lookup ONLY for PAID/COMPLETED orders; errors (403/404) are silently ignored
  const { data: payment } = useOrderPayment(
    order?.id,
    Boolean(order?.id && isPaidOrCompleted)
  );

  const errorStatus = getOrderErrorStatusCode(error);
  const isNotFound = errorStatus === 404;

  const handleCopyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`Đã sao chép ${label}.`);
    } catch {
      toast.error(`Không thể sao chép ${label}.`);
    }
  };

  // 1. Loading Skeleton (matches 7/5 layout)
  if (isLoading) {
    return (
      <div className="max-w-[1360px] mx-auto py-4 space-y-6">
        <Skeleton className="h-5 w-44" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 space-y-5">
            <div className="bg-surface border border-hairline rounded-lg p-5 space-y-4">
              <div className="flex flex-col sm:flex-row gap-4">
                <Skeleton className="w-full sm:w-40 aspect-[4/3] rounded-lg shrink-0" />
                <div className="flex-1 space-y-3">
                  <Skeleton className="h-5 w-2/3" />
                  <Skeleton className="h-4 w-1/3" />
                  <Skeleton className="h-8 w-44" />
                </div>
              </div>
            </div>
            <div className="bg-surface border border-hairline rounded-lg p-5 space-y-3">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-12 w-full" />
            </div>
          </div>
          <div className="lg:col-span-5">
            <div className="bg-surface border border-hairline rounded-lg p-5 space-y-4">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 2. 404 Not Found (also returned by BE when a third-party user tries to access someone else's order)
  if (isNotFound || (!order && !isLoading && !isError)) {
    return (
      <div className="max-w-md mx-auto my-16 p-8 text-center bg-surface border border-hairline rounded-lg space-y-5">
        <div className="inline-flex p-3 bg-amber/10 border border-amber/20 text-amber rounded-lg">
          <FileQuestion className="h-9 w-9 stroke-[1.5]" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-xl font-bold text-ink">Đơn hàng không tồn tại</h1>
          <p className="text-xs sm:text-sm text-muted">
            Đơn hàng này không tồn tại hoặc bạn không có quyền xem thông tin đơn hàng.
          </p>
        </div>
        <Link
          to="/orders"
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-ink text-white text-xs font-semibold rounded-lg hover:bg-ink/90 transition-colors"
        >
          <ArrowLeft className="h-4 w-4 stroke-[1.5]" />
          Quay lại danh sách đơn hàng
        </Link>
      </div>
    );
  }

  // 3. Network / Server Error (5xx) — distinct from 404
  if (isError || !order) {
    return (
      <div className="max-w-lg mx-auto my-12 space-y-4">
        <ErrorState
          title="Không thể tải chi tiết đơn hàng"
          error={error}
          onRetry={() => void refetch()}
        />
        <div className="text-center">
          <Link
            to="/orders"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5 stroke-[1.5]" />
            Về danh sách đơn hàng
          </Link>
        </div>
      </div>
    );
  }

  const orderRole = getOrderRole(order, user?.id);
  const showPaymentPanel = shouldShowPaymentPanel(order, user?.id);
  const isSellerPending =
    orderRole === 'SELLER' && order.status === 'PENDING_PAYMENT';

  // Defensive optional timestamp reads
  const orderWithMeta = order as Order & {
    createdAt?: string;
    updatedAt?: string;
  };
  const orderCreatedAt = orderWithMeta.createdAt;
  const orderUpdatedAt = orderWithMeta.updatedAt;
  const paymentPaidAt = payment
    ? (payment as Payment & { paidAt?: string; updatedAt?: string }).paidAt ||
      (payment as Payment & { updatedAt?: string }).updatedAt
    : undefined;

  return (
    <div className="max-w-[1360px] mx-auto pb-12 space-y-6">
      {/* Top Breadcrumb + Refresh */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/orders"
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-muted hover:text-ink transition-colors"
        >
          <ArrowLeft className="h-4 w-4 stroke-[1.5]" />
          <span>Quay lại danh sách đơn hàng</span>
        </Link>

        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-hairline bg-surface text-xs font-medium text-ink hover:border-ink disabled:opacity-60 transition-colors"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 stroke-[1.5] ${isFetching ? 'animate-spin' : ''}`}
          />
          Làm mới
        </button>
      </div>

      {/* Order Title Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline pb-5">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <OrderRoleTag order={order} currentUserId={user?.id} />
            <OrderStatusBadge status={order.status} size="md" />
          </div>
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-[-0.02em] text-ink">
            Chi tiết đơn hàng
          </h1>
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
            <span>Mã đơn hàng:</span>
            <span className="num font-medium text-ink">{order.id}</span>
            <button
              type="button"
              onClick={() => void handleCopyText(order.id, 'mã đơn hàng')}
              aria-label="Sao chép mã đơn hàng"
              className="inline-flex items-center gap-1 text-muted hover:text-ink transition-colors"
            >
              <Copy className="h-3.5 w-3.5 stroke-[1.5]" />
            </button>
          </div>
        </div>
      </div>

      {/* Asymmetric 7/5 Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (7 cols): Product Snapshot, Financial Summary, Metadata */}
        <div className="lg:col-span-7 space-y-5">
          {/* Product Snapshot */}
          <section className="bg-surface border border-hairline rounded-lg p-5 space-y-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
              Sản phẩm trúng đấu giá
            </h2>

            <div className="flex flex-col sm:flex-row gap-4 items-start">
              <AppImage
                src={order.productThumbnail}
                alt={order.productTitle ?? 'Sản phẩm đấu giá'}
                containerClassName="w-full sm:w-40 aspect-[4/3] rounded-lg border border-hairline shrink-0"
              />

              <div className="flex-1 min-w-0 space-y-3">
                <h3 className="text-base sm:text-lg font-semibold text-ink leading-snug">
                  {order.productTitle ?? 'Sản phẩm đấu giá'}
                </h3>

                <div className="flex flex-wrap items-center gap-2.5">
                  {order.productId && (
                    <Link
                      to={`/products/${order.productId}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-hairline bg-canvas text-xs font-medium text-ink hover:border-ink transition-colors"
                    >
                      <Package className="h-3.5 w-3.5 text-muted stroke-[1.5]" />
                      Xem sản phẩm
                      <ExternalLink className="h-3 w-3 text-muted stroke-[1.5]" />
                    </Link>
                  )}

                  {order.auctionId && (
                    <Link
                      to={`/auctions/${order.auctionId}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-hairline bg-surface text-xs font-medium text-ink hover:border-ink transition-colors"
                    >
                      <Gavel className="h-3.5 w-3.5 text-vermilion stroke-[1.5]" />
                      Xem phiên đấu giá
                      <ExternalLink className="h-3 w-3 text-muted stroke-[1.5]" />
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Financial Summary — strictly 100% COD totalAmount (no 10% deposit deduction) */}
          <section className="bg-surface border border-hairline rounded-lg p-5 space-y-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
              Tổng kết thanh toán
            </h2>

            <div className="space-y-2.5 text-sm">
              <div className="flex items-center justify-between gap-4">
                <span className="text-muted">Giá trúng đấu giá</span>
                <span className="num font-medium text-ink">
                  {formatOrderAmount(order.totalAmount)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-4">
                <span className="text-muted">Đơn vị tiền tệ</span>
                <span className="num font-medium text-ink">
                  {order.currency ?? 'VND'}
                </span>
              </div>

              <div className="pt-3 border-t border-hairline flex items-baseline justify-between gap-4">
                <span className="font-semibold text-ink">
                  Tổng cần thanh toán (100%)
                </span>
                <span className="num text-xl sm:text-2xl font-bold text-vermilion">
                  {formatOrderAmount(order.totalAmount)}
                </span>
              </div>
            </div>
          </section>

          {/* Order Metadata */}
          <section className="bg-surface border border-hairline rounded-lg p-5 space-y-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">
              Thông tin đơn hàng
            </h2>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
              <div className="p-3.5 rounded-lg bg-canvas border border-hairline space-y-1">
                <dt className="text-xs text-muted">Mã đơn hàng</dt>
                <dd className="num font-medium text-ink break-all">{order.id}</dd>
              </div>

              <div className="p-3.5 rounded-lg bg-canvas border border-hairline space-y-1">
                <dt className="text-xs text-muted">Mã phiên đấu giá</dt>
                <dd className="num font-medium text-ink break-all">
                  {order.auctionId ?? 'Chưa cập nhật'}
                </dd>
              </div>

              <div className="p-3.5 rounded-lg bg-canvas border border-hairline space-y-1">
                <dt className="text-xs text-muted flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 stroke-[1.5]" />
                  Ngày tạo đơn
                </dt>
                <dd className="num font-medium text-ink">
                  {orderCreatedAt
                    ? formatLocalTime(orderCreatedAt)
                    : 'Chưa cập nhật'}
                </dd>
              </div>

              <div className="p-3.5 rounded-lg bg-canvas border border-hairline space-y-1">
                <dt className="text-xs text-muted">Vai trò của bạn</dt>
                <dd className="pt-0.5">
                  {orderRole ? (
                    <OrderRoleTag order={order} currentUserId={user?.id} />
                  ) : (
                    <span className="text-muted">Không xác định</span>
                  )}
                </dd>
              </div>

              {orderUpdatedAt && (
                <div className="p-3.5 rounded-lg bg-canvas border border-hairline space-y-1">
                  <dt className="text-xs text-muted">Cập nhật lần cuối</dt>
                  <dd className="num font-medium text-ink">
                    {formatLocalTime(orderUpdatedAt)}
                  </dd>
                </div>
              )}

              {isPaidOrCompleted && paymentPaidAt && (
                <div className="p-3.5 rounded-lg bg-emerald/10 border border-emerald/20 space-y-1">
                  <dt className="text-xs text-emerald flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5 stroke-[1.5]" />
                    Ngày xác nhận thanh toán
                  </dt>
                  <dd className="num font-semibold text-emerald">
                    {formatLocalTime(paymentPaidAt)}
                  </dd>
                </div>
              )}
            </dl>
          </section>
        </div>

        {/* Right Column (5 cols, Sticky): Payment Cockpit or Status Panel */}
        <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-4">
          {/* Buyer + PENDING_PAYMENT: render PaymentPanel (or custom slot) */}
          {showPaymentPanel && (
            <section aria-label="Thanh toán đơn hàng">
              {renderPaymentSlot ? (
                renderPaymentSlot(order)
              ) : (
                <PaymentPanel order={order} />
              )}
            </section>
          )}

          {/* Seller Notice when PENDING_PAYMENT */}
          {isSellerPending && (
            <div
              className="bg-surface border border-hairline rounded-lg p-5 space-y-3"
              role="status"
            >
              <div className="flex items-start gap-3 p-3.5 rounded-lg bg-amber/10 border border-amber/20 text-amber">
                <Clock className="h-5 w-5 shrink-0 mt-0.5 stroke-[1.5]" />
                <div className="space-y-1 text-xs sm:text-sm">
                  <p className="font-semibold">Đang chờ người mua thanh toán</p>
                  <p className="text-ink/80">
                    Người mua chưa hoàn tất xác nhận thanh toán COD. Hệ thống sẽ cập
                    nhật trạng thái đơn hàng ngay khi giao dịch được xác nhận.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* PAID or COMPLETED confirmation */}
          {isPaidOrCompleted && (
            <div
              className="bg-emerald/10 border border-emerald/25 rounded-lg p-5 space-y-3"
              role="status"
            >
              <div className="flex items-center gap-2 text-emerald font-semibold text-sm sm:text-base">
                <CheckCircle2 className="h-5 w-5 shrink-0 stroke-[1.5]" />
                <span>
                  {order.status === 'COMPLETED'
                    ? 'Đơn hàng đã hoàn tất'
                    : 'Đơn hàng đã được thanh toán'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-ink/85 leading-relaxed">
                Số tiền{' '}
                <span className="num font-bold text-ink">
                  {formatOrderAmount(order.totalAmount)}
                </span>{' '}
                đã được hệ thống ghi nhận hoàn tất.
              </p>
              {payment?.id && (
                <div className="pt-2 border-t border-emerald/20 text-xs text-muted">
                  Mã giao dịch:{' '}
                  <span className="num font-medium text-ink">{payment.id}</span>
                </div>
              )}
            </div>
          )}

          {/* CANCELLED notice */}
          {order.status === 'CANCELLED' && (
            <div
              className="bg-vermilion/10 border border-vermilion/25 rounded-lg p-5 space-y-2"
              role="status"
            >
              <div className="flex items-center gap-2 text-vermilion font-semibold text-sm sm:text-base">
                <XCircle className="h-5 w-5 shrink-0 stroke-[1.5]" />
                <span>Đơn hàng đã bị hủy</span>
              </div>
              <p className="text-xs sm:text-sm text-ink/80 leading-relaxed">
                Đơn hàng này đã bị hủy và không thể tiếp tục thanh toán.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
