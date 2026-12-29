import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import type { Order } from '@/contracts/api.generated';
import type { PaymentMethodV03 } from '@/api/payment.api';
import { ApiError } from '@/api/client';
import { formatLocalTime } from '@/lib/time';
import { isPositiveVnd, subtractVnd } from '@/lib/money';
import { ErrorState, Skeleton, StatusBadge } from '@/components/common';
import {
  formatOrderAmount,
  getOrderErrorStatusCode,
} from '@/features/orders/utils/orderHelpers';
import { invalidateOrderQueries } from '@/features/orders/hooks/useOrders';
import { useCreatePayment, usePaymentByOrder } from './hooks/usePayments';
import { useSavedCards } from './hooks/useSavedCards';
import { AddCardModal } from './components/AddCardModal';
import {
  buildCreatePaymentBody,
  canRetryPayment,
  getOrCreatePaymentKey,
  getPaymentStatusMeta,
  isSafePaymentRedirectUrl,
  isVnpayEnabled,
  resolvePaymentMethod,
  saveVnpayPendingOrderId,
  type IdempotencyKeyState,
} from './utils/paymentHelpers';
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  Plus,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';

export interface PaymentPanelProps {
  order: Order;
}

export const PaymentPanel: React.FC<PaymentPanelProps> = ({ order }) => {
  const queryClient = useQueryClient();
  const vnpayEnabled = isVnpayEnabled();

  const [selectedMethod, setSelectedMethod] = useState<PaymentMethodV03>('CARD');
  const [selectedCardId, setSelectedCardId] = useState<string>('');
  const [addCardModalOpen, setAddCardModalOpen] = useState(false);
  const [keyState, setKeyState] = useState<IdempotencyKeyState>(() =>
    getOrCreatePaymentKey(null, order.id, 'CARD')
  );
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [orderMissingError, setOrderMissingError] = useState(false);
  const [codConfirmOpen, setCodConfirmOpen] = useState(false);

  const { data: savedCardList, isLoading: isLoadingCards } = useSavedCards(true);
  const savedCards = savedCardList?.items ?? [];
  const defaultCardId =
    savedCards.find((c) => c.isDefault)?.id ?? savedCards[0]?.id ?? '';
  const activeCardId = selectedCardId || defaultCardId;

  const hasDeposit = isPositiveVnd(order.depositAmount ?? '');
  const payableAmount =
    order.payableAmount ??
    (hasDeposit
      ? subtractVnd(order.totalAmount, order.depositAmount as string)
      : order.totalAmount);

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

  const handleMethodSelect = (method: PaymentMethodV03) => {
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

  const executeCreatePayment = async () => {
    if (createPaymentMutation.isPending) return;
    if (selectedMethod === 'VNPAY' && !vnpayEnabled) return;

    setSubmitError(null);
    setOrderMissingError(false);

    if (selectedMethod === 'CARD' && !activeCardId) {
      setSubmitError('Vui lòng chọn hoặc thêm một thẻ thanh toán trước khi tiếp tục.');
      return;
    }

    const activeKeyState = getOrCreatePaymentKey(
      keyState,
      order.id,
      selectedMethod
    );
    setKeyState(activeKeyState);

    const body = buildCreatePaymentBody(
      order.id,
      selectedMethod,
      selectedMethod === 'CARD' ? activeCardId : undefined
    );

    try {
      const created = await createPaymentMutation.mutateAsync({
        input: body,
        idempotencyKey: activeKeyState.key,
      });

      // Reset key after a completed request so next distinct attempt gets a fresh key
      setKeyState(getOrCreatePaymentKey(null, order.id, selectedMethod));
      setCodConfirmOpen(false);

      if (
        selectedMethod === 'VNPAY' &&
        isSafePaymentRedirectUrl(created.paymentUrl)
      ) {
        saveVnpayPendingOrderId(order.id);
        window.location.assign(created.paymentUrl as string);
        return;
      }

      if (selectedMethod === 'CARD') {
        toast.success('Thanh toán bằng thẻ thành công! Đơn hàng đã chuyển sang chờ giao hàng.');
        return;
      }

      toast.success(
        'Đã tạo yêu cầu thanh toán COD. Chờ Admin xác nhận sau khi thu tiền mặt.'
      );
    } catch (err: unknown) {
      setCodConfirmOpen(false);
      const status = getOrderErrorStatusCode(err);

      if (status === 409) {
        await refetchPayment();
        await invalidateOrderQueries(queryClient, order.id);
        const msg =
          'Đơn hàng đã có yêu cầu thanh toán trước đó hoặc đã được thanh toán. Hệ thống đã tải lại trạng thái mới nhất.';
        setSubmitError(msg);
        toast.error(msg);
        // Terminal conflict: rotate key for any future distinct attempt
        setKeyState(getOrCreatePaymentKey(null, order.id, selectedMethod));
        return;
      }

      if (status === 501) {
        const msg =
          'Cổng thanh toán VNPay chưa được cấu hình trên máy chủ. Vui lòng chọn thanh toán COD.';
        setSubmitError(msg);
        toast.error(msg);
        setKeyState(getOrCreatePaymentKey(null, order.id, selectedMethod));
        return;
      }

      if (status === 404) {
        const msg = 'Đơn hàng không tồn tại hoặc bạn không còn quyền truy cập.';
        setOrderMissingError(true);
        setSubmitError(msg);
        toast.error(msg);
        setKeyState(getOrCreatePaymentKey(null, order.id, selectedMethod));
        return;
      }

      if (status === 400 || status === 403) {
        const msg =
          err instanceof ApiError
            ? err.message
            : 'Không thể khởi tạo thanh toán. Vui lòng kiểm tra lại.';
        setSubmitError(msg);
        toast.error(msg);
        setKeyState(getOrCreatePaymentKey(null, order.id, selectedMethod));
        return;
      }

      // Network / timeout error: preserve activeKeyState.key so retry sends the SAME Idempotency-Key
      const msg =
        err instanceof Error
          ? err.message
          : 'Không thể kết nối đến máy chủ. Vui lòng thử lại.';
      setSubmitError(msg);
      toast.error(msg);
    }
  };

  useEffect(() => {
    if (!codConfirmOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !createPaymentMutation.isPending) {
        setCodConfirmOpen(false);
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [codConfirmOpen, createPaymentMutation.isPending]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (createPaymentMutation.isPending) return;
    if (selectedMethod === 'VNPAY' && !vnpayEnabled) return;

    if (selectedMethod === 'COD') {
      setSubmitError(null);
      setOrderMissingError(false);
      setCodConfirmOpen(true);
      return;
    }

    await executeCreatePayment();
  };

  // 1. Loading State
  if (isLoading) {
    return (
      <div className="bg-surface border border-hairline rounded-lg p-5 space-y-4">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-20 w-full rounded-lg" />
        <Skeleton className="h-10 w-full rounded-lg" />
      </div>
    );
  }

  // 2. Non-404 Error State (5xx, 403, Network)
  if (isFetchFatalError) {
    return (
      <ErrorState
        title="Không thể kiểm tra trạng thái thanh toán"
        error={error}
        onRetry={() => void handleRefreshStatus()}
      />
    );
  }

  const hasExistingPayment = Boolean(payment && !isNoPaymentYet);
  const canCreateNewPayment = canRetryPayment(
    isNoPaymentYet ? undefined : payment,
    isNoPaymentYet
  );

  const statusMeta = payment ? getPaymentStatusMeta(payment.status) : null;
  const resolvedMethod = resolvePaymentMethod(payment);
  const expiresAt = payment?.expiresAt ?? undefined;
  const hasVnpayPendingUrl =
    payment?.status === 'PENDING' &&
    resolvedMethod === 'VNPAY' &&
    isSafePaymentRedirectUrl(payment.paymentUrl);
  const isCodPending =
    payment?.status === 'PENDING' && resolvedMethod === 'COD';

  const existingStatusDescription = (() => {
    if (!payment || !statusMeta) return '';
    if (hasVnpayPendingUrl) {
      return 'Yêu cầu thanh toán VNPay đang chờ hoàn tất. Nếu bạn vừa thanh toán xong trên cổng VNPay, vui lòng chờ hệ thống ghi nhận IPN (hoặc đợi phiên hết hạn để tạo giao dịch mới).';
    }
    if (isCodPending) {
      return hasDeposit
        ? 'Yêu cầu thanh toán COD (phần còn lại sau khấu trừ cọc) đã được tạo. Đơn hàng đang chờ Quản trị viên xác nhận giao hàng & thu hộ.'
        : 'Yêu cầu thanh toán COD (100% giá trị đơn hàng) đã được tạo. Đơn hàng đang chờ Quản trị viên xác nhận sau khi thu tiền mặt.';
    }
    if (payment.status === 'EXPIRED') {
      return resolvedMethod === 'VNPAY'
        ? 'Phiên thanh toán VNPay trước đó đã hết hạn. Bạn có thể chọn phương thức bên dưới để tạo yêu cầu thanh toán mới.'
        : 'Phiên thanh toán trước đó đã hết hạn. Bạn có thể chọn phương thức bên dưới để tạo yêu cầu thanh toán mới.';
    }
    if (payment.status === 'FAILED') {
      return resolvedMethod === 'VNPAY'
        ? 'Giao dịch thanh toán VNPay trước đó không thành công hoặc đã bị hủy. Bạn có thể chọn phương thức bên dưới để thử lại.'
        : 'Giao dịch thanh toán trước đó không thành công. Bạn có thể chọn phương thức bên dưới để thử lại.';
    }
    return statusMeta.description;
  })();

  return (
    <div className="bg-surface border border-hairline rounded-2xl shadow-md shadow-slate-900/5 p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-hairline">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-primary stroke-[1.75]" />
            <h2 className="text-lg font-bold text-ink">
              Phương thức thanh toán
            </h2>
          </div>
          <p className="text-sm text-muted">
            Số tiền cần thanh toán:{' '}
            <span className="num text-lg font-extrabold text-primary">
              {formatOrderAmount(payableAmount)}
            </span>
          </p>
        </div>

        {hasExistingPayment && (
          <button
            type="button"
            onClick={() => void handleRefreshStatus()}
            disabled={isFetching}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-outline bg-surface text-xs sm:text-sm font-semibold text-ink hover:border-primary disabled:opacity-60 transition-colors"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 stroke-[1.75] ${isFetching ? 'animate-spin' : ''}`}
            />
            Làm mới
          </button>
        )}
      </div>

      {/* Existing Payment Status Box */}
      {hasExistingPayment && payment && statusMeta && (
        <div className="rounded-xl border border-hairline bg-surface-low p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {resolvedMethod && (
                <StatusBadge domain="paymentMethod" status={resolvedMethod} />
              )}
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${statusMeta.className}`}
              >
                {payment.status === 'SUCCESS' ? (
                  <CheckCircle2 className="h-3.5 w-3.5 stroke-[1.75]" />
                ) : (
                  <Clock className="h-3.5 w-3.5 stroke-[1.75]" />
                )}
                {statusMeta.label}
              </span>
            </div>

            <span className="text-xs text-muted">
              Mã GD:{' '}
              <strong className="num text-ink font-semibold">{payment.id}</strong>
            </span>
          </div>

          <p className="text-sm text-ink/90 leading-relaxed">
            {existingStatusDescription}
          </p>

          {payment.status === 'PENDING' && expiresAt && (
            <div className="p-3 rounded-lg bg-amber-soft border border-amber-border text-xs sm:text-sm text-amber-strong flex items-center justify-between gap-2">
              <span className="font-medium">Thời hạn hoàn tất:</span>
              <span className="num font-bold text-ink">
                {formatLocalTime(expiresAt)}
              </span>
            </div>
          )}

          {hasVnpayPendingUrl && payment.paymentUrl && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => {
                  saveVnpayPendingOrderId(order.id);
                  window.location.assign(payment.paymentUrl as string);
                }}
                className="w-full h-12 inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-primary hover:bg-primary-hover text-white text-sm sm:text-base font-bold transition-colors shadow-xs"
              >
                <span>Tiếp tục thanh toán VNPay</span>
                <ExternalLink className="h-4 w-4 stroke-[2]" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Submit Error Banner */}
      {submitError && (
        <div
          className="flex flex-col gap-2 p-3.5 rounded-xl bg-danger-soft border border-danger-border text-sm text-danger-strong"
          role="alert"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 stroke-[1.75]" />
            <span>{submitError}</span>
          </div>
          {orderMissingError && (
            <div>
              <Link
                to="/orders"
                className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold underline hover:text-ink"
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
          <fieldset className="space-y-3">
            <legend className="text-xs font-bold uppercase tracking-wider text-muted">
              Chọn phương thức thanh toán
            </legend>

            <div className="space-y-3">
              {/* Saved Card Option (CARD) */}
              <div
                className={`p-4 rounded-xl border-2 transition-all space-y-3 ${
                  selectedMethod === 'CARD'
                    ? 'border-primary bg-surface-low'
                    : 'border-hairline hover:border-outline bg-surface'
                }`}
              >
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="CARD"
                    checked={selectedMethod === 'CARD'}
                    onChange={() => handleMethodSelect('CARD')}
                    disabled={createPaymentMutation.isPending}
                    className="mt-1 h-4 w-4 accent-[#2563EB]"
                  />
                  <div className="space-y-1 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <CreditCard className="h-4 w-4 text-primary stroke-[1.75]" />
                        <span className="text-sm sm:text-base font-bold text-ink">
                          Thẻ đã lưu (CARD)
                        </span>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-soft text-emerald-strong text-xs font-bold">
                        Xác nhận ngay
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-muted leading-relaxed">
                      Thanh toán trực tiếp phần còn lại bằng thẻ đã lưu; đơn hàng chuyển sang chờ giao hàng ngay lập tức.
                    </p>
                  </div>
                </label>

                {selectedMethod === 'CARD' && (
                  <div className="pl-7 space-y-2.5 pt-2 border-t border-hairline">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-ink">
                        Chọn thẻ thanh toán
                      </span>
                      <button
                        type="button"
                        onClick={() => setAddCardModalOpen(true)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Thêm thẻ mới
                      </button>
                    </div>

                    {isLoadingCards ? (
                      <Skeleton className="h-12 w-full rounded-lg" />
                    ) : savedCards.length === 0 ? (
                      <p className="text-xs text-muted">
                        Chưa có thẻ nào. Bấm &ldquo;Thêm thẻ mới&rdquo; để lưu thẻ demo.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {savedCards.map((card) => (
                          <label
                            key={card.id}
                            className={`flex items-center justify-between gap-2 p-2.5 rounded-lg border cursor-pointer text-xs ${
                              activeCardId === card.id
                                ? 'border-primary bg-surface'
                                : 'border-hairline bg-surface/70'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <input
                                type="radio"
                                name="selectedSavedCard"
                                value={card.id}
                                checked={activeCardId === card.id}
                                onChange={() => setSelectedCardId(card.id)}
                                className="h-3.5 w-3.5 accent-[#2563EB]"
                              />
                              <span className="num font-bold text-ink">
                                {card.cardBrand} •••• {card.last4}
                              </span>
                              <span className="text-muted truncate">
                                ({card.cardHolderName})
                              </span>
                            </div>
                            {card.isDefault && (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-soft text-emerald-strong">
                                Mặc định
                              </span>
                            )}
                          </label>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* COD Option */}
              <label
                className={`flex items-start gap-3 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                  selectedMethod === 'COD'
                    ? 'border-primary bg-surface-low'
                    : 'border-hairline hover:border-outline bg-surface'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value="COD"
                  checked={selectedMethod === 'COD'}
                  onChange={() => handleMethodSelect('COD')}
                  disabled={createPaymentMutation.isPending}
                  className="mt-1 h-4 w-4 accent-[#2563EB]"
                />
                <div className="space-y-1 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Banknote className="h-4 w-4 text-emerald-strong stroke-[1.75]" />
                      <span className="text-sm sm:text-base font-bold text-ink">
                        Thanh toán khi nhận hàng (COD)
                      </span>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-primary-container text-on-primary-container text-xs font-bold">
                      {hasDeposit ? 'Phần còn lại' : '100% giá trị'}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-muted leading-relaxed">
                    {hasDeposit
                      ? 'Thanh toán phần còn lại bằng tiền mặt khi nhận hàng; Quản trị viên xác nhận giao hàng & thu hộ.'
                      : 'Thanh toán toàn bộ bằng tiền mặt trực tiếp; Quản trị viên xác nhận trên hệ thống sau khi thu tiền.'}
                  </p>
                </div>
              </label>

              {/* VNPay Option */}
              <label
                className={`flex items-start gap-3 p-4 rounded-xl border-2 transition-all ${
                  !vnpayEnabled
                    ? 'border-hairline bg-surface-low/50 opacity-65 cursor-not-allowed'
                    : selectedMethod === 'VNPAY'
                      ? 'border-primary bg-surface-low cursor-pointer'
                      : 'border-hairline hover:border-outline bg-surface cursor-pointer'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value="VNPAY"
                  checked={selectedMethod === 'VNPAY'}
                  onChange={() => handleMethodSelect('VNPAY')}
                  disabled={!vnpayEnabled || createPaymentMutation.isPending}
                  className="mt-1 h-4 w-4 accent-[#2563EB] disabled:cursor-not-allowed"
                />
                <div className="space-y-1 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-primary stroke-[1.75]" />
                      <span className="text-sm sm:text-base font-bold text-ink">
                        Cổng thanh toán VNPay
                      </span>
                    </div>
                    {!vnpayEnabled && (
                      <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-surface-container text-muted border border-outline">
                        Sắp hỗ trợ
                      </span>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm text-muted leading-relaxed">
                    Thanh toán trực tuyến qua cổng VNPay (QR Pay / Thẻ ATM nội địa / Thẻ quốc tế).
                  </p>
                </div>
              </label>
            </div>
          </fieldset>

          <button
            type="submit"
            disabled={
              createPaymentMutation.isPending ||
              (selectedMethod === 'VNPAY' && !vnpayEnabled) ||
              (selectedMethod === 'CARD' && !activeCardId)
            }
            className="w-full h-12 inline-flex items-center justify-center gap-2 px-5 rounded-xl bg-primary hover:bg-primary-hover text-white text-base font-bold disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-xs"
          >
            <CreditCard className="h-5 w-5 stroke-[1.75]" />
            <span>
              {createPaymentMutation.isPending
                ? 'Đang khởi tạo thanh toán...'
                : selectedMethod === 'CARD'
                  ? `Thanh toán bằng thẻ (${formatOrderAmount(payableAmount)})`
                  : selectedMethod === 'COD'
                    ? 'Xác nhận yêu cầu COD'
                    : 'Thanh toán qua VNPay'}
            </span>
          </button>
        </form>
      )}

      {/* COD Selection Confirmation Modal */}
      {codConfirmOpen && (
        <div
          className="fixed inset-0 z-50 bg-ink/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="buyer-cod-confirm-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !createPaymentMutation.isPending) {
              setCodConfirmOpen(false);
            }
          }}
        >
          <div className="w-full max-w-md bg-surface border border-hairline rounded-2xl shadow-xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-amber-soft border border-amber-border text-amber-strong shrink-0">
                <Banknote className="h-5 w-5 stroke-[1.75]" />
              </div>
              <div className="space-y-1">
                <h3
                  id="buyer-cod-confirm-title"
                  className="text-lg font-bold text-ink"
                >
                  Xác nhận chọn thanh toán COD
                </h3>
                <p className="text-xs sm:text-sm text-muted">
                  Vui lòng kiểm tra kỹ thông tin trước khi xác nhận.
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-surface-low border border-hairline space-y-2.5 text-xs sm:text-sm">
              {order.productTitle && (
                <div className="flex justify-between gap-3">
                  <span className="text-muted shrink-0">Sản phẩm:</span>
                  <span className="font-semibold text-ink text-right truncate">
                    {order.productTitle}
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-3">
                <span className="text-muted shrink-0">Mã đơn hàng:</span>
                <span className="num font-semibold text-ink truncate">
                  {order.id}
                </span>
              </div>
              <div className="flex justify-between gap-3 pt-2 border-t border-hairline">
                <span className="text-muted shrink-0">
                  Số tiền cần thanh toán:
                </span>
                <span className="num text-base font-extrabold text-primary">
                  {formatOrderAmount(payableAmount)}
                </span>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-amber-soft border border-amber-border text-xs sm:text-sm text-ink leading-relaxed">
              Do đây là đơn hàng thắng đấu giá, sau khi xác nhận chọn{' '}
              <strong>thanh toán COD</strong>, phương thức này sẽ được khóa
              trong thời hạn chờ thu tiền (7 ngày) và{' '}
              <strong>không thể tự hủy hoặc chuyển sang VNPay</strong>.
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setCodConfirmOpen(false)}
                disabled={createPaymentMutation.isPending}
                className="h-11 px-4 rounded-xl border border-outline bg-surface hover:border-primary text-sm font-semibold text-ink disabled:opacity-50 transition-colors"
              >
                Quay lại
              </button>
              <button
                type="button"
                onClick={() => void executeCreatePayment()}
                disabled={createPaymentMutation.isPending}
                className="h-11 px-5 rounded-xl bg-primary hover:bg-primary-hover text-white text-sm font-bold disabled:opacity-50 transition-colors"
              >
                {createPaymentMutation.isPending
                  ? 'Đang khởi tạo...'
                  : 'Đồng ý chọn COD'}
              </button>
            </div>
          </div>
        </div>
      )}

      <AddCardModal
        isOpen={addCardModalOpen}
        onClose={() => setAddCardModalOpen(false)}
        onSuccess={(card) => {
          setSelectedCardId(card.id);
          setSubmitError(null);
        }}
      />
    </div>
  );
};
