import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import type { Order, Payment, PaymentMethod } from '@/contracts/api.generated';
import { ApiError } from '@/api/client';
import { formatLocalTime } from '@/lib/time';
import {
  formatOrderAmount,
  getOrderErrorStatusCode,
} from '@/features/orders/utils/orderHelpers';
import { invalidateOrderQueries } from '@/features/orders/hooks/useOrders';
import { useCreatePayment, usePaymentByOrder } from './hooks/usePayments';
import {
  buildCreatePaymentBody,
  getOrCreatePaymentKey,
  getPaymentStatusMeta,
  isSafePaymentRedirectUrl,
  isVnpayEnabled,
  type IdempotencyKeyState,
} from './utils/paymentHelpers';
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';

export interface PaymentPanelProps {
  order: Order;
}

export const PaymentPanel: React.FC<PaymentPanelProps> = ({ order }) => {
  const queryClient = useQueryClient();
  const vnpayEnabled = isVnpayEnabled();

  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>('COD');
  const [keyState, setKeyState] = useState<IdempotencyKeyState>(() =>
    getOrCreatePaymentKey(null, order.id, 'COD')
  );
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [orderMissingError, setOrderMissingError] = useState(false);

  const {
    data: payment,
    isLoading,
    isFetching,
    isError,
    error,
    refetch: refetchPayment,
  } = usePaymentByOrder(order.id, true);

  const createPaymentMutation = useCreatePayment();

  // If payment transitions to SUCCESS (e.g. via polling or manual refresh),
  // invalidate order queries so OrderDetailPage refreshes to PAID.
  useEffect(() => {
    if (payment?.status === 'SUCCESS') {
      void invalidateOrderQueries(queryClient, order.id);
    }
  }, [payment?.status, order.id, queryClient]);

  const paymentFetchStatus = getOrderErrorStatusCode(error);
  // 404 means no payment attempt has been created yet (normal initial state, NOT an error)
  const isNoPaymentYet = isError && paymentFetchStatus === 404;
  const isFetchFatalError = isError && paymentFetchStatus !== 404;

  const handleMethodSelect = (method: PaymentMethod) => {
    if (method === 'VNPAY' && !vnpayEnabled) return;
    setSelectedMethod(method);
    setSubmitError(null);
    // Generate a fresh key when switching method
    setKeyState((prev) => getOrCreatePaymentKey(prev, order.id, method));
  };

  const handleRefreshStatus = async () => {
    setSubmitError(null);
    await refetchPayment();
    await invalidateOrderQueries(queryClient, order.id);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (createPaymentMutation.isPending) return;
    if (selectedMethod === 'VNPAY' && !vnpayEnabled) return;

    setSubmitError(null);
    setOrderMissingError(false);

    const activeKeyState = getOrCreatePaymentKey(
      keyState,
      order.id,
      selectedMethod
    );
    setKeyState(activeKeyState);

    const body = buildCreatePaymentBody(order.id, selectedMethod);

    try {
      const created = await createPaymentMutation.mutateAsync({
        input: body,
        idempotencyKey: activeKeyState.key,
      });

      // Reset key after a completed request so next distinct attempt gets a fresh key
      setKeyState(getOrCreatePaymentKey(null, order.id, selectedMethod));

      if (
        selectedMethod === 'VNPAY' &&
        isSafePaymentRedirectUrl(created.paymentUrl)
      ) {
        window.location.assign(created.paymentUrl as string);
      }
    } catch (err: unknown) {
      const status = getOrderErrorStatusCode(err);

      if (status === 409) {
        await refetchPayment();
        await invalidateOrderQueries(queryClient, order.id);
        setSubmitError(
          'Đơn hàng đã có yêu cầu thanh toán trước đó hoặc đã được thanh toán. Hệ thống đã tải lại trạng thái mới nhất.'
        );
        // Terminal conflict: rotate key for any future distinct attempt
        setKeyState(getOrCreatePaymentKey(null, order.id, selectedMethod));
        return;
      }

      if (status === 501) {
        setSubmitError('Cổng thanh toán VNPay chưa được cấu hình.');
        setKeyState(getOrCreatePaymentKey(null, order.id, selectedMethod));
        return;
      }

      if (status === 404) {
        setOrderMissingError(true);
        setSubmitError('Đơn hàng không tồn tại hoặc bạn không còn quyền truy cập.');
        setKeyState(getOrCreatePaymentKey(null, order.id, selectedMethod));
        return;
      }

      if (status === 400 || status === 403) {
        setSubmitError(
          err instanceof ApiError
            ? err.message
            : 'Không thể khởi tạo thanh toán. Vui lòng kiểm tra lại.'
        );
        setKeyState(getOrCreatePaymentKey(null, order.id, selectedMethod));
        return;
      }

      // Network / timeout error: preserve activeKeyState.key so retry sends the SAME Idempotency-Key
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Không thể kết nối đến máy chủ. Vui lòng thử lại.'
      );
    }
  };

  // 1. Loading State
  if (isLoading) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs animate-pulse space-y-4">
        <div className="h-5 bg-slate-200 rounded w-48" />
        <div className="h-20 bg-slate-200 rounded-xl" />
        <div className="h-10 bg-slate-200 rounded-xl w-44" />
      </div>
    );
  }

  // 2. Non-404 Error State (5xx, 403, Network)
  if (isFetchFatalError) {
    return (
      <div
        className="bg-white border border-red-200 rounded-2xl p-6 shadow-xs space-y-3"
        role="alert"
      >
        <div className="flex items-center gap-2 text-red-700 font-bold text-sm">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>Không thể kiểm tra trạng thái thanh toán</span>
        </div>
        <p className="text-xs sm:text-sm text-slate-600">
          {error instanceof Error
            ? error.message
            : 'Đã có lỗi xảy ra khi tải thông tin thanh toán.'}
        </p>
        <button
          type="button"
          onClick={() => void handleRefreshStatus()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold hover:bg-red-700 transition"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Thử lại
        </button>
      </div>
    );
  }

  const hasExistingPayment = Boolean(payment && !isNoPaymentYet);
  const canCreateNewPayment =
    isNoPaymentYet ||
    !payment ||
    payment.status === 'FAILED' ||
    payment.status === 'EXPIRED';

  const statusMeta = payment ? getPaymentStatusMeta(payment.status) : null;
  // Defensive optional read: OpenAPI Payment schema does not declare expiresAt
  const expiresAt = payment
    ? (payment as Payment & { expiresAt?: string }).expiresAt
    : undefined;
  const hasVnpayPendingUrl =
    payment?.status === 'PENDING' &&
    isSafePaymentRedirectUrl(payment.paymentUrl);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-xs space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
            <CreditCard className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              Thanh toán đơn hàng
            </h2>
            <p className="text-xs text-slate-500">
              Số tiền cần thanh toán:{' '}
              <span className="font-bold text-indigo-600">
                {formatOrderAmount(order.totalAmount)}
              </span>
            </p>
          </div>
        </div>

        {hasExistingPayment && (
          <button
            type="button"
            onClick={() => void handleRefreshStatus()}
            disabled={isFetching}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 transition"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`}
            />
            Làm mới trạng thái
          </button>
        )}
      </div>

      {/* Existing Payment Status Box */}
      {hasExistingPayment && payment && statusMeta && (
        <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${statusMeta.className}`}
            >
              {payment.status === 'SUCCESS' ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <Clock className="h-3.5 w-3.5" />
              )}
              {statusMeta.label}
            </span>

            <span className="text-xs font-mono text-slate-500">
              Mã tham chiếu: <strong className="text-slate-800">{payment.id}</strong>
            </span>
          </div>

          <p className="text-xs sm:text-sm text-slate-700">
            {payment.status === 'PENDING' && !hasVnpayPendingUrl
              ? 'Yêu cầu thanh toán COD đã được tạo. Đơn hàng đang chờ Admin xác nhận đã thu tiền mặt.'
              : statusMeta.description}
          </p>

          {expiresAt && (
            <p className="text-xs text-slate-600">
              Thời hạn thanh toán:{' '}
              <span className="font-semibold text-slate-900">
                {formatLocalTime(expiresAt)}
              </span>
            </p>
          )}

          {hasVnpayPendingUrl && payment.paymentUrl && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => window.location.assign(payment.paymentUrl as string)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 transition"
              >
                <span>Tiếp tục thanh toán VNPay</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Submit Error Banner */}
      {submitError && (
        <div
          className="flex flex-col gap-2 p-4 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800"
          role="alert"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
            <span>{submitError}</span>
          </div>
          {orderMissingError && (
            <div>
              <Link
                to="/orders"
                className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 underline hover:text-red-900"
              >
                Quay về danh sách đơn hàng
              </Link>
            </div>
          )}
        </div>
      )}

      {/* Payment Method Selection Form (when 404 or FAILED/EXPIRED) */}
      {canCreateNewPayment && (
        <form onSubmit={handleSubmit} className="space-y-4">
          <fieldset className="space-y-2.5">
            <legend className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Chọn phương thức thanh toán
            </legend>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* COD Option */}
              <label
                className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition ${selectedMethod === 'COD'
                    ? 'border-indigo-500 bg-indigo-50/50 ring-1 ring-indigo-300'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value="COD"
                  checked={selectedMethod === 'COD'}
                  onChange={() => handleMethodSelect('COD')}
                  disabled={createPaymentMutation.isPending}
                  className="mt-1 h-4 w-4 text-indigo-600 focus:ring-indigo-500"
                />
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5">
                    <Banknote className="h-4 w-4 text-emerald-600" />
                    <span className="text-sm font-bold text-slate-900">
                      Thanh toán khi nhận hàng (COD)
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Thanh toán tiền mặt trực tiếp; Admin xác nhận sau khi thu tiền.
                  </p>
                </div>
              </label>

              {/* VNPay Option */}
              <label
                className={`flex items-start gap-3 p-4 rounded-xl border transition ${!vnpayEnabled
                    ? 'border-slate-200 bg-slate-50 opacity-70 cursor-not-allowed'
                    : selectedMethod === 'VNPAY'
                      ? 'border-indigo-500 bg-indigo-50/50 ring-1 ring-indigo-300 cursor-pointer'
                      : 'border-slate-200 hover:border-slate-300 bg-white cursor-pointer'
                  }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value="VNPAY"
                  checked={selectedMethod === 'VNPAY'}
                  onChange={() => handleMethodSelect('VNPAY')}
                  disabled={!vnpayEnabled || createPaymentMutation.isPending}
                  className="mt-1 h-4 w-4 text-indigo-600 focus:ring-indigo-500 disabled:cursor-not-allowed"
                />
                <div className="space-y-1 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5">
                      <ShieldCheck className="h-4 w-4 text-indigo-600" />
                      <span className="text-sm font-bold text-slate-900">
                        VNPay
                      </span>
                    </div>
                    {!vnpayEnabled && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-200 text-slate-600">
                        Sắp hỗ trợ
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    Thanh toán trực tuyến qua cổng VNPay (thẻ nội địa / QR).
                  </p>
                </div>
              </label>
            </div>
          </fieldset>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={
                createPaymentMutation.isPending ||
                (selectedMethod === 'VNPAY' && !vnpayEnabled)
              }
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-xs sm:text-sm font-semibold hover:bg-indigo-700 disabled:opacity-60 disabled:cursor-not-allowed transition shadow-xs"
            >
              <CreditCard className="h-4 w-4" />
              <span>
                {createPaymentMutation.isPending
                  ? 'Đang khởi tạo thanh toán...'
                  : selectedMethod === 'COD'
                    ? 'Xác nhận thanh toán COD'
                    : 'Thanh toán qua VNPay'}
              </span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

