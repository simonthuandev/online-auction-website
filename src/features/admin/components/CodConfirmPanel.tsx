import React, { useState } from 'react';
import { toast } from 'sonner';
import type { Order, Payment } from '@/contracts/api.generated';
import { ApiError } from '@/api/client';
import { orderApi } from '@/api/order.api';
import { paymentApi } from '@/api/payment.api';
import { formatVnd } from '@/lib/money';
import { formatLocalTime } from '@/lib/time';
import { StatusBadge } from '@/components/common';
import { resolvePaymentMethod } from '@/features/payments/utils/paymentHelpers';
import { useAdminConfirmCod } from '../hooks/useAdmin';
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  Search,
} from 'lucide-react';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface CodLookupResult {
  payment: Payment;
  order: Order | null;
}

export const CodConfirmPanel: React.FC = () => {
  const [orderIdInput, setOrderIdInput] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [result, setResult] = useState<CodLookupResult | null>(null);

  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  const confirmCodMutation = useAdminConfirmCod();

  const runLookup = async (trimmedOrderId: string) => {
    setLookupError(null);
    setLookupLoading(true);

    try {
      const [payment, order] = await Promise.all([
        paymentApi.getPaymentByOrderId(trimmedOrderId),
        orderApi.getOrder(trimmedOrderId).catch(() => null),
      ]);
      setResult({ payment, order });
    } catch (err: unknown) {
      setResult(null);
      const status = err instanceof ApiError ? err.statusCode : undefined;
      if (status === 404) {
        setLookupError(
          'Không tìm thấy giao dịch thanh toán cho mã đơn hàng này. Người mua có thể chưa tạo yêu cầu thanh toán COD.'
        );
      } else if (err instanceof Error && err.message) {
        setLookupError(err.message);
      } else {
        setLookupError('Không thể tra cứu giao dịch thanh toán. Vui lòng thử lại.');
      }
    } finally {
      setLookupLoading(false);
    }
  };

  const handleLookupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = orderIdInput.trim();
    if (!UUID_REGEX.test(trimmed)) {
      setLookupError('Vui lòng nhập đúng định dạng mã đơn hàng (UUID).');
      setResult(null);
      return;
    }
    await runLookup(trimmed);
  };

  const handleConfirmCod = async () => {
    if (!result) return;
    setConfirmError(null);

    try {
      const updatedPayment = await confirmCodMutation.mutateAsync(
        result.payment.id
      );
      const refreshedOrder = await orderApi
        .getOrder(updatedPayment.orderId)
        .catch(() => result.order);

      setResult({
        payment: updatedPayment,
        order: refreshedOrder,
      });
      setConfirmModalOpen(false);
      toast.success('Đã xác nhận thu tiền COD thành công.');
    } catch (err: unknown) {
      const status = err instanceof ApiError ? err.statusCode : undefined;
      const msg =
        status === 409
          ? 'Giao dịch này đã được xác nhận hoặc không ở trạng thái chờ COD.'
          : err instanceof Error
            ? err.message
            : 'Không thể xác nhận thu tiền COD. Vui lòng thử lại.';
      setConfirmError(msg);
      toast.error(msg);
      await runLookup(result.payment.orderId);
    }
  };

  const payment = result?.payment;
  const order = result?.order;

  const paymentMeta = payment
    ? (payment as Payment & {
        createdAt?: string;
        expiresAt?: string | null;
      })
    : null;
  const resolvedMethod = resolvePaymentMethod(payment);
  const isCodPending =
    Boolean(payment) &&
    resolvedMethod === 'COD' &&
    payment?.status === 'PENDING';
  const totalAmount = payment?.amount ?? order?.totalAmount ?? '0';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="border-b border-hairline pb-5 space-y-1">
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-ink">
          Xác nhận thu tiền COD
        </h1>
        <p className="text-xs sm:text-sm text-muted">
          Tra cứu theo mã đơn hàng (UUID) để kiểm tra giao dịch COD đang chờ và xác
          nhận đã thu đủ 100% tiền mặt.
        </p>
      </div>

      {/* Lookup Form */}
      <section className="bg-surface border border-hairline rounded-lg p-5 space-y-4">
        <form
          onSubmit={handleLookupSubmit}
          className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-end"
        >
          <div className="flex-1 space-y-1.5">
            <label
              htmlFor="cod-order-id"
              className="block text-xs font-semibold text-ink"
            >
              Mã đơn hàng (UUID)
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted stroke-[1.5]" />
              <input
                id="cod-order-id"
                type="text"
                value={orderIdInput}
                onChange={(e) => setOrderIdInput(e.target.value)}
                placeholder="Ví dụ: 550e8400-e29b-41d4-a716-446655440000"
                disabled={lookupLoading}
                className="num w-full h-10 pl-9 pr-3 rounded-lg bg-canvas border border-hairline text-sm text-ink placeholder:text-muted focus:outline-hidden focus:border-ink transition-colors"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={lookupLoading}
            className="h-10 px-4 rounded-lg bg-ink hover:bg-ink/90 text-white text-xs sm:text-sm font-semibold whitespace-nowrap disabled:opacity-50 transition-colors"
          >
            {lookupLoading ? 'Đang tra cứu...' : 'Tra cứu giao dịch'}
          </button>
        </form>

        {lookupError && (
          <div
            className="flex items-start gap-2.5 p-3.5 rounded-lg bg-vermilion/10 border border-vermilion/25 text-xs sm:text-sm text-vermilion"
            role="alert"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 stroke-[1.5]" />
            <span>{lookupError}</span>
          </div>
        )}
      </section>

      {/* Lookup Result */}
      {payment && (
        <section className="bg-surface border border-hairline rounded-lg p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-hairline">
            <div className="space-y-1">
              <h2 className="text-base font-bold text-ink">
                Thông tin giao dịch thanh toán
              </h2>
              {order?.productTitle && (
                <p className="text-xs sm:text-sm text-muted">
                  Sản phẩm: <span className="text-ink font-medium">{order.productTitle}</span>
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {resolvedMethod && (
                <StatusBadge domain="paymentMethod" status={resolvedMethod} />
              )}
              <StatusBadge domain="payment" status={payment.status} showDot />
            </div>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
            <div className="p-3.5 rounded-lg bg-canvas border border-hairline space-y-1">
              <dt className="text-xs text-muted">Mã giao dịch</dt>
              <dd className="num font-medium text-ink break-all">{payment.id}</dd>
            </div>

            <div className="p-3.5 rounded-lg bg-canvas border border-hairline space-y-1">
              <dt className="text-xs text-muted">Mã đơn hàng</dt>
              <dd className="num font-medium text-ink break-all">
                {payment.orderId}
              </dd>
            </div>

            <div className="p-3.5 rounded-lg bg-canvas border border-hairline space-y-1">
              <dt className="text-xs text-muted">Số tiền cần thu (100%)</dt>
              <dd className="num text-lg font-bold text-vermilion">
                {formatVnd(totalAmount)}
              </dd>
            </div>

            {order?.status && (
              <div className="p-3.5 rounded-lg bg-canvas border border-hairline space-y-1">
                <dt className="text-xs text-muted">Trạng thái đơn hàng</dt>
                <dd className="pt-0.5">
                  <StatusBadge domain="order" status={order.status} showDot />
                </dd>
              </div>
            )}

            {paymentMeta?.createdAt && (
              <div className="p-3.5 rounded-lg bg-canvas border border-hairline space-y-1">
                <dt className="text-xs text-muted">Thời gian tạo giao dịch</dt>
                <dd className="num font-medium text-ink">
                  {formatLocalTime(paymentMeta.createdAt)}
                </dd>
              </div>
            )}

            {paymentMeta?.expiresAt && (
              <div className="p-3.5 rounded-lg bg-canvas border border-hairline space-y-1">
                <dt className="text-xs text-muted">Thời hạn thanh toán</dt>
                <dd className="num font-medium text-ink">
                  {formatLocalTime(paymentMeta.expiresAt)}
                </dd>
              </div>
            )}
          </dl>

          {/* Action / Status Footer */}
          {isCodPending ? (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-hairline">
              <p className="text-xs text-muted">
                Chỉ xác nhận sau khi đã nhận đủ tiền mặt từ người mua.
              </p>
              <button
                type="button"
                onClick={() => {
                  setConfirmError(null);
                  setConfirmModalOpen(true);
                }}
                className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-vermilion hover:bg-vermilion/90 text-white text-xs sm:text-sm font-semibold transition-colors"
              >
                <Banknote className="h-4 w-4 stroke-[1.5]" />
                Xác nhận đã thu tiền COD
              </button>
            </div>
          ) : payment.status === 'SUCCESS' ? (
            <div className="flex items-center gap-2 p-3.5 rounded-lg bg-emerald/10 border border-emerald/25 text-xs sm:text-sm text-emerald">
              <CheckCircle2 className="h-4 w-4 shrink-0 stroke-[1.5]" />
              <span>Giao dịch đã được xác nhận thanh toán thành công.</span>
            </div>
          ) : (
            <div className="p-3.5 rounded-lg bg-stone border border-hairline text-xs sm:text-sm text-muted">
              {resolvedMethod === 'VNPAY'
                ? payment.status === 'EXPIRED'
                  ? 'Phiên thanh toán VNPay này đã hết hạn và không áp dụng xác nhận COD. Người mua có thể chọn thanh toán lại trên trang chi tiết đơn hàng.'
                  : payment.status === 'FAILED'
                    ? 'Giao dịch VNPay này đã thất bại/bị hủy và không áp dụng xác nhận COD. Người mua có thể tạo lại yêu cầu thanh toán mới.'
                    : 'Giao dịch này đang sử dụng phương thức VNPay, không thể xác nhận thu tiền COD.'
                : payment.status === 'EXPIRED'
                  ? 'Yêu cầu thanh toán COD này đã hết hạn. Người mua cần tạo lại yêu cầu thanh toán mới.'
                  : 'Giao dịch này không ở trạng thái chờ xác nhận thu tiền COD.'}
            </div>
          )}
        </section>
      )}

      {/* Confirm COD Modal */}
      {confirmModalOpen && payment && (
        <div
          className="fixed inset-0 z-50 bg-ink/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-cod-modal-title"
        >
          <div className="bg-surface border border-ink rounded-lg max-w-md w-full p-6 space-y-4">
            <h2
              id="confirm-cod-modal-title"
              className="text-lg font-bold text-ink"
            >
              Xác nhận đã thu đủ tiền COD
            </h2>
            <p className="text-xs sm:text-sm text-muted leading-relaxed">
              Thao tác này sẽ chuyển giao dịch sang trạng thái hoàn tất và cập nhật
              đơn hàng sang đã thanh toán.
            </p>

            <div className="p-3.5 rounded-lg bg-canvas border border-hairline space-y-1.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-muted">Mã đơn hàng:</span>
                <span className="num font-medium text-ink">
                  {payment.orderId}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted">Số tiền thu (100%):</span>
                <span className="num font-bold text-vermilion">
                  {formatVnd(totalAmount)}
                </span>
              </div>
            </div>

            {confirmError && (
              <div
                className="p-3 rounded-lg bg-vermilion/10 border border-vermilion/25 text-xs text-vermilion"
                role="alert"
              >
                {confirmError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setConfirmModalOpen(false)}
                disabled={confirmCodMutation.isPending}
                className="h-9 px-4 rounded-lg border border-hairline bg-surface text-xs font-medium text-ink hover:border-ink disabled:opacity-50 transition-colors"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmCod()}
                disabled={confirmCodMutation.isPending}
                className="h-9 px-4 rounded-lg bg-vermilion hover:bg-vermilion/90 text-white text-xs font-semibold disabled:opacity-50 transition-colors"
              >
                {confirmCodMutation.isPending
                  ? 'Đang xác nhận...'
                  : 'Xác nhận thu tiền'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
