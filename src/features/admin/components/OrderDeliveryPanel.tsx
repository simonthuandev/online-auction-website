import React, { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import type { Order, OrderStatus } from '@/contracts/api.generated';
import type { PaymentMethodV03 } from '@/api/payment.api';
import { formatVnd, isPositiveVnd } from '@/lib/money';
import { formatLocalTime } from '@/lib/time';
import {
  EmptyState,
  ErrorState,
  Skeleton,
  StatusBadge,
} from '@/components/common';
import {
  useAdminCancelDefaultOrder,
  useAdminCodPayments,
  useAdminDeliverOrder,
  useAdminOrders,
} from '../hooks/useAdmin';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  Search,
  Truck,
  XCircle,
} from 'lucide-react';

export const OrderDeliveryPanel: React.FC = () => {
  const [statusFilter, setStatusFilter] = useState<OrderStatus | 'ALL'>('ALL');
  const [methodFilter, setMethodFilter] = useState<PaymentMethodV03 | 'ALL'>(
    'ALL'
  );
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);

  const [deliverTarget, setDeliverTarget] = useState<Order | null>(null);
  const [deliveryNote, setDeliveryNote] = useState('');
  const [cancelTarget, setCancelTarget] = useState<Order | null>(null);
  const [cancelReason, setCancelReason] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const {
    data: orderPage,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useAdminOrders({
    page,
    pageSize: methodFilter === 'COD' ? 50 : 15,
    status: statusFilter === 'ALL' ? undefined : statusFilter,
    // Pending COD orders have paymentMethod=null in order_db until delivered;
    // omit backend filter for COD so pending COD orders are included and matched via payment-service.
    paymentMethod:
      methodFilter === 'ALL' || methodFilter === 'COD'
        ? undefined
        : methodFilter,
    search: debouncedSearch || undefined,
  });

  const {
    data: pendingCodPage,
    refetch: refetchPendingCod,
  } = useAdminCodPayments({ status: 'PENDING', pageSize: 100 });

  const pendingCodOrderIds = useMemo(
    () => new Set((pendingCodPage?.items ?? []).map((p) => p.orderId)),
    [pendingCodPage?.items]
  );

  const deliverMutation = useAdminDeliverOrder();
  const cancelDefaultMutation = useAdminCancelDefaultOrder();

  const visibleOrders = useMemo(() => {
    const orders = orderPage?.items ?? [];
    if (methodFilter !== 'COD') return orders;
    return orders.filter(
      (o) => o.paymentMethod === 'COD' || pendingCodOrderIds.has(o.id)
    );
  }, [orderPage?.items, methodFilter, pendingCodOrderIds]);
  const total = orderPage?.total ?? 0;
  const totalPages =
    methodFilter === 'COD' ? 1 : Math.max(1, Math.ceil(total / 15));

  const handleConfirmDeliver = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deliverTarget || deliverMutation.isPending) return;
    try {
      await deliverMutation.mutateAsync({
        orderId: deliverTarget.id,
        deliveryNote: deliveryNote.trim() || undefined,
      });
      toast.success(
        `Đã xác nhận giao hàng & hoàn tất đơn #${deliverTarget.id.slice(0, 8)}`
      );
      setDeliverTarget(null);
      setDeliveryNote('');
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : 'Không thể xác nhận giao hàng lúc này.'
      );
    }
  };

  const handleConfirmCancelDefault = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTarget || cancelDefaultMutation.isPending) return;
    const trimmed = cancelReason.trim();
    if (trimmed.length < 3) {
      toast.error('Vui lòng nhập lý do hủy đơn (ít nhất 3 ký tự).');
      return;
    }
    try {
      await cancelDefaultMutation.mutateAsync({
        orderId: cancelTarget.id,
        reason: trimmed,
      });
      toast.success(
        `Đã hủy đơn quá hạn #${cancelTarget.id.slice(0, 8)}, tịch thu cọc và trả sản phẩm về READY.`
      );
      setCancelTarget(null);
      setCancelReason('');
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : 'Không thể hủy đơn quá hạn lúc này.'
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-ink">
            Quản lý Giao hàng & Hoàn tất đơn
          </h1>
          <p className="text-xs sm:text-sm text-muted mt-0.5">
            Xác nhận giao hàng cho đơn Online (CARD/VNPay), xác nhận giao & thu COD, hoặc hủy đơn quá hạn để tịch thu cọc.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            void refetch();
            void refetchPendingCod();
          }}
          disabled={isFetching}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-outline bg-surface text-xs sm:text-sm font-semibold text-ink hover:border-primary disabled:opacity-60"
        >
          <RefreshCw
            className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`}
          />
          Làm mới
        </button>
      </div>

      {/* Filters */}
      <div className="bg-surface border border-hairline rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="h-4 w-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Tìm theo tên sản phẩm hoặc mã đơn..."
            className="w-full h-10 pl-9 pr-3 rounded-xl border border-outline bg-surface text-xs sm:text-sm text-ink focus:border-primary outline-none"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as OrderStatus | 'ALL');
            setPage(1);
          }}
          aria-label="Lọc trạng thái đơn hàng"
          className="h-10 px-3 rounded-xl border border-outline bg-surface text-xs sm:text-sm text-ink focus:border-primary outline-none"
        >
          <option value="ALL">Tất cả trạng thái</option>
          <option value="PENDING_PAYMENT">Chờ thanh toán</option>
          <option value="PAID">Đã thanh toán (Chờ giao)</option>
          <option value="COMPLETED">Hoàn tất</option>
          <option value="CANCELLED">Đã hủy</option>
        </select>

        <select
          value={methodFilter}
          onChange={(e) => {
            setMethodFilter(e.target.value as PaymentMethodV03 | 'ALL');
            setPage(1);
          }}
          aria-label="Lọc phương thức thanh toán"
          className="h-10 px-3 rounded-xl border border-outline bg-surface text-xs sm:text-sm text-ink focus:border-primary outline-none"
        >
          <option value="ALL">Tất cả phương thức</option>
          <option value="CARD">Thẻ đã lưu (CARD)</option>
          <option value="VNPAY">VNPay</option>
          <option value="COD">COD (Thu hộ)</option>
        </select>
      </div>

      {/* Table / List */}
      {isLoading && (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((n) => (
            <Skeleton key={n} className="h-24 w-full rounded-2xl" />
          ))}
        </div>
      )}

      {!isLoading && isError && (
        <ErrorState
          title="Không thể tải danh sách đơn hàng"
          error={error}
          onRetry={() => void refetch()}
        />
      )}

      {!isLoading && !isError && visibleOrders.length === 0 && (
        <EmptyState
          title="Không có đơn hàng phù hợp"
          description="Thử thay đổi bộ lọc trạng thái hoặc từ khóa tìm kiếm."
        />
      )}

      {!isLoading && !isError && visibleOrders.length > 0 && (
        <div className="space-y-3">
          {visibleOrders.map((order) => {
            const hasPendingCod =
              order.status === 'PENDING_PAYMENT' &&
              (order.paymentMethod === 'COD' ||
                pendingCodOrderIds.has(order.id));
            const displayPaymentMethod =
              order.paymentMethod ?? (hasPendingCod ? 'COD' : null);
            const canDeliverOnline = order.status === 'PAID';
            const canDeliverCod = hasPendingCod;
            const canDeliver = canDeliverOnline || canDeliverCod;
            const canCancelDefault = order.status === 'PENDING_PAYMENT';

            return (
              <div
                key={order.id}
                className="bg-surface border border-hairline rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="num text-xs font-bold text-primary">
                      #{order.id.slice(0, 8)}
                    </span>
                    <StatusBadge domain="order" status={order.status} size="sm" />
                    {displayPaymentMethod && (
                      <StatusBadge
                        domain="paymentMethod"
                        status={displayPaymentMethod}
                        size="sm"
                      />
                    )}
                    {hasPendingCod && (
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-soft text-amber-strong border border-amber-border">
                        Chờ thu hộ
                      </span>
                    )}
                  </div>

                  <h3 className="text-sm sm:text-base font-bold text-ink truncate">
                    {order.productTitle}
                  </h3>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                    <span>
                      Giá chốt:{' '}
                      <strong className="num text-ink">
                        {formatVnd(order.totalAmount)}
                      </strong>
                    </span>
                    {isPositiveVnd(order.depositAmount ?? '') && (
                      <span>
                        Cọc đã trừ:{' '}
                        <strong className="num text-emerald-strong">
                          -{formatVnd(order.depositAmount ?? '0')}
                        </strong>
                      </span>
                    )}
                    <span>
                      Cần thu:{' '}
                      <strong className="num text-primary">
                        {formatVnd(order.payableAmount ?? order.totalAmount)}
                      </strong>
                    </span>
                    {order.createdAt && (
                      <span className="num">
                        Tạo: {formatLocalTime(order.createdAt)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {canDeliver && (
                    <button
                      type="button"
                      onClick={() => {
                        setDeliverTarget(order);
                        setDeliveryNote('');
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-strong text-white text-xs font-bold hover:opacity-90 transition"
                    >
                      <Truck className="h-3.5 w-3.5" />
                      {canDeliverCod
                        ? 'Xác nhận giao & thu COD'
                        : 'Xác nhận đã giao hàng'}
                    </button>
                  )}

                  {canCancelDefault && (
                    <button
                      type="button"
                      onClick={() => {
                        setCancelTarget(order);
                        setCancelReason('Người thắng quá hạn thanh toán');
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-danger-border bg-surface text-danger-strong text-xs font-bold hover:bg-danger-soft transition"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Hủy đơn quá hạn
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-3 border-t border-hairline text-xs text-muted">
              <span>
                Trang <strong className="text-ink">{page}</strong> /{' '}
                <strong className="text-ink">{totalPages}</strong> (Tổng {total}{' '}
                đơn)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-hairline bg-surface hover:bg-surface-low disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" /> Trước
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-hairline bg-surface hover:bg-surface-low disabled:opacity-40"
                >
                  Sau <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Deliver Confirmation Modal */}
      {deliverTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleConfirmDeliver}
            className="w-full max-w-md bg-surface border border-hairline rounded-2xl shadow-xl p-5 space-y-4"
          >
            <h3 className="text-base font-bold text-ink">
              {deliverTarget.status === 'PENDING_PAYMENT'
                ? 'Xác nhận giao hàng & thu tiền COD'
                : 'Xác nhận đã giao hàng'}
            </h3>
            <p className="text-xs sm:text-sm text-muted">
              Đơn hàng{' '}
              <strong className="num text-ink">
                #{deliverTarget.id.slice(0, 8)}
              </strong>{' '}
              — {deliverTarget.productTitle}. Đơn sẽ chuyển sang trạng thái{' '}
              <strong className="text-emerald-strong">Hoàn tất</strong>.
            </p>
            <div className="space-y-1.5">
              <label
                htmlFor="admin-delivery-note"
                className="block text-xs font-semibold text-ink"
              >
                Ghi chú giao hàng (tùy chọn)
              </label>
              <input
                id="admin-delivery-note"
                type="text"
                value={deliveryNote}
                onChange={(e) => setDeliveryNote(e.target.value)}
                placeholder="Ví dụ: Đã giao tận tay khách hàng..."
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-outline bg-surface text-ink focus:border-primary outline-none"
              />
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDeliverTarget(null)}
                disabled={deliverMutation.isPending}
                className="px-4 py-2 rounded-xl border border-outline text-xs font-semibold text-ink hover:bg-surface-low"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={deliverMutation.isPending}
                className="px-4 py-2 rounded-xl bg-emerald-strong text-white text-xs font-bold hover:opacity-90 disabled:opacity-60"
              >
                {deliverMutation.isPending ? 'Đang xử lý...' : 'Xác nhận'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Cancel Default Confirmation Modal */}
      {cancelTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleConfirmCancelDefault}
            className="w-full max-w-md bg-surface border border-hairline rounded-2xl shadow-xl p-5 space-y-4"
          >
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-xl bg-danger-soft text-danger-strong shrink-0">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-ink">
                  Hủy đơn quá hạn & Tịch thu cọc
                </h3>
                <p className="text-xs text-muted mt-0.5">
                  Thao tác này sẽ chuyển đơn sang <strong>Đã hủy</strong>, tịch thu tiền cọc (nếu có) và tự động trả sản phẩm từ <strong>SOLD → READY</strong> để Người bán có thể mở phiên đấu giá lại.
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-cancel-reason"
                className="block text-xs font-semibold text-ink"
              >
                Lý do hủy đơn <span className="text-danger-strong">*</span>
              </label>
              <textarea
                id="admin-cancel-reason"
                rows={2}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-outline bg-surface text-ink focus:border-primary outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                disabled={cancelDefaultMutation.isPending}
                className="px-4 py-2 rounded-xl border border-outline text-xs font-semibold text-ink hover:bg-surface-low"
              >
                Đóng
              </button>
              <button
                type="submit"
                disabled={cancelDefaultMutation.isPending}
                className="px-4 py-2 rounded-xl bg-danger-strong text-white text-xs font-bold hover:opacity-90 disabled:opacity-60"
              >
                {cancelDefaultMutation.isPending
                  ? 'Đang hủy...'
                  : 'Xác nhận hủy & tịch thu cọc'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

