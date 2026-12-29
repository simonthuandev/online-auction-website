import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import type { Order, Payment } from '@/contracts/api.generated';
import { useAppSelector } from '@/store';
import { formatLocalTime } from '@/lib/time';
import { isPositiveVnd, subtractVnd } from '@/lib/money';
import { AppImage, ErrorState, Skeleton } from '@/components/common';
import { PaymentPanel } from '@/features/payments/PaymentPanel';
import { OrderProgressStepper } from './components/OrderProgressStepper';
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
  const isPendingPayment = order?.status === 'PENDING_PAYMENT';

  // Shares queryKey ['payments', 'order', orderId] with PaymentPanel; never retries on 404/403
  const { data: payment } = useOrderPayment(
    order?.id,
    Boolean(order?.id && (isPaidOrCompleted || isPendingPayment))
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
      <div className="max-w-md mx-auto my-16 p-8 text-center bg-surface border border-hairline rounded-2xl shadow-xs space-y-5">
        <div className="inline-flex p-3.5 bg-amber-soft border border-amber-border text-amber-strong rounded-xl">
          <FileQuestion className="h-9 w-9 stroke-[1.5]" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-xl font-bold text-ink">Đơn hàng không tồn tại</h1>
          <p className="text-sm text-muted">
            Đơn hàng này không tồn tại hoặc bạn không có quyền xem thông tin đơn hàng.
          </p>
        </div>
        <Link
          to="/orders"
          className="inline-flex items-center justify-center gap-2 h-11 px-5 bg-primary hover:bg-primary-hover text-white text-sm font-semibold rounded-xl transition-colors"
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
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-primary transition-colors"
          >
            <ArrowLeft className="h-4 w-4 stroke-[1.5]" />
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

  const orderCreatedAt = order.createdAt;
  const orderUpdatedAt = order.updatedAt;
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
          className="inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-primary transition-colors"
        >
          <ArrowLeft className="h-4 w-4 stroke-[1.75]" />
          <span>Quay lại danh sách đơn hàng</span>
        </Link>

        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-outline bg-surface text-sm font-semibold text-ink hover:border-primary disabled:opacity-60 transition-colors"
        >
          <RefreshCw
            className={`h-4 w-4 stroke-[1.75] ${isFetching ? 'animate-spin' : ''}`}
          />
          Làm mới
        </button>
      </div>

      {/* Order Title Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline pb-5">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <OrderRoleTag order={order} currentUserId={user?.id} />
            <OrderStatusBadge status={order.status} size="md" />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-[-0.02em] text-ink">
              Đơn hàng{' '}
              <span className="num text-primary">
                #{order.id.slice(0, 8).toUpperCase()}
              </span>
            </h1>
            <button
              type="button"
              onClick={() => void handleCopyText(order.id, 'mã đơn hàng')}
              aria-label="Sao chép mã đơn hàng"
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-surface-low border border-hairline text-xs font-medium text-muted hover:text-primary hover:border-primary transition-colors"
            >
              <Copy className="h-3.5 w-3.5 stroke-[1.75]" />
              <span className="num hidden sm:inline">{order.id}</span>
            </button>
          </div>
          {orderCreatedAt && (
            <p className="text-xs sm:text-sm text-muted flex items-center gap-1.5">
              <Calendar className="h-4 w-4 stroke-[1.5]" />
              <span>Thời gian tạo đơn:</span>
              <span className="num font-semibold text-ink">
                {formatLocalTime(orderCreatedAt)}
              </span>
            </p>
          )}
        </div>
      </div>

      {/* Full-width 4-Step DB Progress Stepper */}
      <OrderProgressStepper order={order} payment={payment} />

      {/* Asymmetric 7/5 Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (7 cols): Product Snapshot, Financial Summary, Metadata */}
        <div className="lg:col-span-7 space-y-5">
          {/* Product Snapshot */}
          <section className="bg-surface border border-hairline rounded-2xl shadow-xs p-5 sm:p-6 space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-muted">
              Hiện vật trúng đấu giá
            </h2>

            <div className="flex flex-col sm:flex-row gap-4 items-start">
              <AppImage
                src={order.productThumbnail}
                alt={order.productTitle ?? 'Sản phẩm đấu giá'}
                containerClassName="w-full sm:w-44 aspect-[4/3] rounded-xl border border-hairline bg-surface-low shrink-0"
              />

              <div className="flex-1 min-w-0 space-y-3">
                <h3 className="text-lg sm:text-xl font-bold text-ink leading-snug">
                  {order.productTitle ?? 'Sản phẩm đấu giá'}
                </h3>

                <div className="flex flex-wrap items-center gap-2.5">
                  {order.productId && (
                    <Link
                      to={`/products/${order.productId}`}
                      className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border border-outline bg-surface text-xs sm:text-sm font-semibold text-ink hover:border-primary transition-colors"
                    >
                      <Package className="h-4 w-4 text-muted stroke-[1.5]" />
                      Xem sản phẩm
                      <ExternalLink className="h-3.5 w-3.5 text-muted stroke-[1.5]" />
                    </Link>
                  )}

                  {order.auctionId && (
                    <Link
                      to={`/auctions/${order.auctionId}`}
                      className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border border-primary/20 bg-surface-low text-xs sm:text-sm font-semibold text-on-primary-container hover:bg-primary-container transition-colors"
                    >
                      <Gavel className="h-4 w-4 text-primary stroke-[1.75]" />
                      Xem phiên đấu giá
                      <ExternalLink className="h-3.5 w-3.5 text-primary/70 stroke-[1.5]" />
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Financial Summary — supports deposit deduction */}
          <section className="bg-surface border border-hairline rounded-2xl shadow-xs p-5 sm:p-6 space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-muted">
              Bảng kê quyết toán trúng thầu
            </h2>

            <div className="space-y-3 text-sm sm:text-base">
              <div className="flex items-center justify-between gap-4">
                <span className="text-muted">Giá trúng đấu giá</span>
                <span className="num font-semibold text-ink">
                  {formatOrderAmount(order.totalAmount)}
                </span>
              </div>

              {isPositiveVnd(order.depositAmount ?? '') && (
                <div className="flex items-center justify-between gap-4 text-emerald-strong">
                  <span>Tiền cọc đã khấu trừ</span>
                  <span className="num font-semibold">
                    -{formatOrderAmount(order.depositAmount)}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between gap-4">
                <span className="text-muted">Đơn vị tiền tệ</span>
                <span className="num font-semibold text-ink">
                  {order.currency ?? 'VND'}
                </span>
              </div>

              <div className="p-4 rounded-xl bg-surface-low border border-hairline flex items-baseline justify-between gap-4">
                <div>
                  <span className="block font-bold text-ink">
                    {isPositiveVnd(order.depositAmount ?? '')
                      ? 'Số tiền còn cần thanh toán'
                      : 'Tổng số tiền cần thanh toán'}
                  </span>
                  <span className="block text-xs text-muted mt-0.5">
                    {isPositiveVnd(order.depositAmount ?? '')
                      ? 'Giá chốt đã trừ tiền cọc giữ chỗ'
                      : 'Thanh toán 100% giá trị đơn hàng'}
                  </span>
                </div>
                <span className="num text-2xl sm:text-3xl font-extrabold text-primary">
                  {formatOrderAmount(
                    order.payableAmount ??
                      (isPositiveVnd(order.depositAmount ?? '')
                        ? subtractVnd(
                            order.totalAmount,
                            order.depositAmount as string
                          )
                        : order.totalAmount)
                  )}
                </span>
              </div>
            </div>
          </section>

          {/* Cancellation Reason / Delivery Info */}
          {order.status === 'CANCELLED' && (
            <section
              className="bg-danger-soft border border-danger-border rounded-2xl p-5 space-y-1.5 text-sm text-danger-strong"
              role="status"
            >
              <p className="font-bold">Đơn hàng đã bị hủy</p>
              {order.cancellationReason && (
                <p className="text-xs sm:text-sm">
                  Lý do: {order.cancellationReason}
                </p>
              )}
              {isPositiveVnd(order.depositAmount ?? '') && (
                <p className="text-xs opacity-90">
                  Tiền cọc ({formatOrderAmount(order.depositAmount)}) đã bị tịch thu theo quy định quá hạn thanh toán.
                </p>
              )}
            </section>
          )}

          {order.status === 'COMPLETED' &&
            (order.deliveredAt || order.deliveryNote) && (
              <section className="bg-emerald-soft border border-emerald-border rounded-2xl p-5 space-y-1.5 text-sm text-emerald-strong">
                <p className="font-bold">Thông tin giao hàng & Hoàn tất</p>
                {order.deliveredAt && (
                  <p className="text-xs sm:text-sm">
                    Thời gian giao hàng:{' '}
                    <span className="num font-semibold">
                      {formatLocalTime(order.deliveredAt)}
                    </span>
                  </p>
                )}
                {order.deliveryNote && (
                  <p className="text-xs sm:text-sm">
                    Ghi chú: {order.deliveryNote}
                  </p>
                )}
              </section>
            )}

          {/* Order Metadata */}
          <section className="bg-surface border border-hairline rounded-2xl shadow-xs p-5 sm:p-6 space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-muted">
              Thông tin đơn hàng
            </h2>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <div className="p-4 rounded-xl bg-surface-low border border-hairline space-y-1">
                <dt className="text-xs text-muted">Mã đơn hàng</dt>
                <dd className="num font-semibold text-ink break-all">{order.id}</dd>
              </div>

              <div className="p-4 rounded-xl bg-surface-low border border-hairline space-y-1">
                <dt className="text-xs text-muted">Mã phiên đấu giá</dt>
                <dd className="num font-semibold text-ink break-all">
                  {order.auctionId ?? 'Chưa cập nhật'}
                </dd>
              </div>

              <div className="p-4 rounded-xl bg-surface-low border border-hairline space-y-1">
                <dt className="text-xs text-muted flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 stroke-[1.5]" />
                  Ngày tạo đơn
                </dt>
                <dd className="num font-semibold text-ink">
                  {orderCreatedAt
                    ? formatLocalTime(orderCreatedAt)
                    : 'Chưa cập nhật'}
                </dd>
              </div>

              <div className="p-4 rounded-xl bg-surface-low border border-hairline space-y-1">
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
                <div className="p-4 rounded-xl bg-surface-low border border-hairline space-y-1">
                  <dt className="text-xs text-muted">Cập nhật lần cuối</dt>
                  <dd className="num font-semibold text-ink">
                    {formatLocalTime(orderUpdatedAt)}
                  </dd>
                </div>
              )}

              {isPaidOrCompleted && paymentPaidAt && (
                <div className="p-4 rounded-xl bg-emerald-soft border border-emerald-border space-y-1">
                  <dt className="text-xs font-semibold text-emerald-strong flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 stroke-[1.75]" />
                    Ngày xác nhận thanh toán
                  </dt>
                  <dd className="num font-bold text-emerald-strong">
                    {formatLocalTime(paymentPaidAt)}
                  </dd>
                </div>
              )}
            </dl>
          </section>
        </div>

        {/* Right Column (5 cols, Sticky): Payment Cockpit or Status Panel */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-4">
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
              className="bg-surface border border-hairline rounded-2xl shadow-xs p-5 space-y-3"
              role="status"
            >
              <div className="flex items-start gap-3 p-4 rounded-xl bg-amber-soft border border-amber-border text-amber-strong">
                <Clock className="h-5 w-5 shrink-0 mt-0.5 stroke-[1.75]" />
                <div className="space-y-1 text-sm">
                  <p className="font-bold">Đang chờ người mua thanh toán</p>
                  <p className="text-ink/85 text-xs sm:text-sm leading-relaxed">
                    Người mua chưa hoàn tất thanh toán. Hệ thống sẽ cập
                    nhật trạng thái đơn hàng ngay khi giao dịch được xác nhận.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* PAID or COMPLETED confirmation */}
          {isPaidOrCompleted && (
            <div
              className="bg-emerald-soft border border-emerald-border rounded-2xl p-6 space-y-3"
              role="status"
            >
              <div className="flex items-center gap-2.5 text-emerald-strong font-bold text-base sm:text-lg">
                <CheckCircle2 className="h-5 w-5 shrink-0 stroke-[2]" />
                <span>
                  {order.status === 'COMPLETED'
                    ? 'Đơn hàng đã hoàn tất'
                    : 'Đơn hàng đã được thanh toán'}
                </span>
              </div>
              <p className="text-sm text-ink/90 leading-relaxed">
                {isPositiveVnd(order.depositAmount ?? '') ? (
                  <>
                    Tổng giá trị đơn hàng{' '}
                    <span className="num font-extrabold text-ink">
                      {formatOrderAmount(order.totalAmount)}
                    </span>{' '}
                    (gồm cọc{' '}
                    <span className="num font-bold text-ink">
                      {formatOrderAmount(order.depositAmount)}
                    </span>{' '}
                    và thanh toán{' '}
                    <span className="num font-bold text-ink">
                      {formatOrderAmount(
                        order.payableAmount ??
                          subtractVnd(
                            order.totalAmount,
                            order.depositAmount as string
                          )
                      )}
                    </span>
                    ) đã được hệ thống ghi nhận hoàn tất.
                  </>
                ) : (
                  <>
                    Số tiền{' '}
                    <span className="num font-extrabold text-ink">
                      {formatOrderAmount(order.totalAmount)}
                    </span>{' '}
                    đã được hệ thống ghi nhận hoàn tất.
                  </>
                )}
              </p>
              {payment?.id && (
                <div className="pt-3 border-t border-emerald-border text-xs sm:text-sm text-emerald-strong">
                  Mã giao dịch:{' '}
                  <span className="num font-bold text-ink">{payment.id}</span>
                </div>
              )}
            </div>
          )}

          {/* CANCELLED notice */}
          {order.status === 'CANCELLED' && (
            <div
              className="bg-danger-soft border border-danger-border rounded-2xl p-6 space-y-2.5"
              role="status"
            >
              <div className="flex items-center gap-2.5 text-danger-strong font-bold text-base sm:text-lg">
                <XCircle className="h-5 w-5 shrink-0 stroke-[2]" />
                <span>Đơn hàng đã bị hủy</span>
              </div>
              <p className="text-sm text-ink/85 leading-relaxed">
                Đơn hàng này đã bị hủy và không thể tiếp tục thanh toán.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
