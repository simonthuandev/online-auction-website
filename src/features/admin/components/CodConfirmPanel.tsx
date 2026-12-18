import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import type { Order, Payment, PaymentStatus } from '@/contracts/api.generated';
import { ApiError } from '@/api/client';
import type { CodPaymentItem } from '@/api/admin.api';
import { orderApi } from '@/api/order.api';
import { paymentApi } from '@/api/payment.api';
import { formatVnd } from '@/lib/money';
import { formatLocalTime } from '@/lib/time';
import {
  EmptyState,
  ErrorState,
  SkeletonTableRow,
  StatusBadge,
} from '@/components/common';
import { resolvePaymentMethod } from '@/features/payments/utils/paymentHelpers';
import {
  useAdminCodPayments,
  useAdminConfirmCod,
} from '../hooks/useAdmin';
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type CodStatusTab = 'PENDING' | 'ALL' | 'SUCCESS' | 'EXPIRED' | 'FAILED';

const COD_STATUS_TABS: ReadonlyArray<{ value: CodStatusTab; label: string }> = [
  { value: 'PENDING', label: 'Chờ xác nhận' },
  { value: 'ALL', label: 'Tất cả' },
  { value: 'SUCCESS', label: 'Thành công' },
  { value: 'EXPIRED', label: 'Đã hết hạn' },
  { value: 'FAILED', label: 'Thất bại' },
];

interface LookupResult {
  payment: Payment;
  order: Order | null;
}

const formatShortUuid = (uuid: string): string =>
  uuid.length > 16 ? `${uuid.slice(0, 8)}…${uuid.slice(-6)}` : uuid;

export const CodConfirmPanel: React.FC = () => {
  const [statusTab, setStatusTab] = useState<CodStatusTab>('PENDING');
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [selectedCod, setSelectedCod] = useState<CodPaymentItem | null>(null);
  const [selectedOrderTitle, setSelectedOrderTitle] = useState<string | null>(
    null
  );
  const [confirmError, setConfirmError] = useState<string | null>(null);

  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupResult, setLookupResult] = useState<LookupResult | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      const next = searchInput.trim();
      setDebouncedSearch((prev) => {
        if (prev !== next) {
          setPage(1);
        }
        return next;
      });
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const queryParams = {
    page,
    pageSize,
    status: statusTab === 'ALL' ? undefined : (statusTab as PaymentStatus),
    search: debouncedSearch || undefined,
  };

  const {
    data: codPage,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useAdminCodPayments(queryParams);

  const confirmCodMutation = useAdminConfirmCod();

  const items = codPage?.items ?? [];
  const total = codPage?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = Math.min(page, totalPages);

  useEffect(() => {
    if (!selectedCod) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !confirmCodMutation.isPending) {
        setSelectedCod(null);
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedCod, confirmCodMutation.isPending]);

  const handleCopy = useCallback(async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`Đã sao chép ${label}.`);
    } catch {
      toast.error(`Không thể sao chép ${label}.`);
    }
  }, []);

  const openConfirmModal = (item: CodPaymentItem) => {
    setSelectedCod(item);
    setSelectedOrderTitle(null);
    setConfirmError(null);
    void orderApi
      .getOrder(item.orderId)
      .then((orderData) => {
        setSelectedOrderTitle(orderData.productTitle ?? null);
      })
      .catch(() => null);
  };

  const handleConfirmCod = async () => {
    if (!selectedCod) return;
    setConfirmError(null);

    try {
      await confirmCodMutation.mutateAsync(selectedCod.id);
      setSelectedCod(null);
      setLookupResult(null);
      toast.success('Đã xác nhận thu tiền COD thành công.');
    } catch (err: unknown) {
      const status = err instanceof ApiError ? err.statusCode : undefined;
      const msg =
        status === 409
          ? 'Giao dịch này đã được xác nhận hoặc không còn ở trạng thái chờ COD.'
          : err instanceof Error
            ? err.message
            : 'Không thể xác nhận thu tiền COD. Vui lòng thử lại.';
      setConfirmError(msg);
      toast.error(msg);
      void refetch();
    }
  };

  const runDirectOrderLookup = async (orderId: string) => {
    setLookupLoading(true);
    setLookupError(null);
    setLookupResult(null);

    try {
      const [payment, order] = await Promise.all([
        paymentApi.getPaymentByOrderId(orderId),
        orderApi.getOrder(orderId).catch(() => null),
      ]);
      setLookupResult({ payment, order });
    } catch (err: unknown) {
      const status = err instanceof ApiError ? err.statusCode : undefined;
      setLookupError(
        status === 404
          ? 'Không tìm thấy giao dịch thanh toán nào cho mã đơn hàng này.'
          : err instanceof Error
            ? err.message
            : 'Không thể tra cứu giao dịch cho mã đơn hàng này.'
      );
    } finally {
      setLookupLoading(false);
    }
  };

  const isExactUuidSearch = UUID_REGEX.test(debouncedSearch);
  const lookupMethod = resolvePaymentMethod(lookupResult?.payment);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-5">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-ink">
            Xác nhận thu tiền COD
          </h1>
          <p className="text-xs sm:text-sm text-muted">
            Danh sách các yêu cầu thanh toán COD 100% giá trị đơn hàng đang chờ
            đối soát và xác nhận đã thu tiền mặt.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl border border-hairline bg-surface hover:border-ink/40 text-sm font-medium text-ink disabled:opacity-60 transition-colors"
        >
          <RefreshCw
            className={`h-4 w-4 stroke-[1.75] ${isFetching ? 'animate-spin' : ''}`}
          />
          <span>Làm mới</span>
        </button>
      </div>

      {/* Filter Toolbar */}
      <section className="bg-surface border border-hairline rounded-2xl p-5 space-y-4">
        {/* Status Tabs */}
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="tablist"
          aria-label="Lọc giao dịch COD theo trạng thái"
        >
          {COD_STATUS_TABS.map((tab) => {
            const active = statusTab === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setStatusTab(tab.value);
                  setPage(1);
                }}
                className={`h-9 px-4 rounded-xl text-sm border transition-colors ${
                  active
                    ? 'bg-primary text-white border-primary font-semibold'
                    : 'bg-surface-low text-ink border-hairline hover:border-ink/40 font-medium'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Search + Counter */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-xl">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted pointer-events-none stroke-[1.5]" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setLookupResult(null);
                setLookupError(null);
              }}
              placeholder="Tìm theo mã đơn hàng hoặc mã giao dịch (UUID / tiền tố)..."
              aria-label="Tìm giao dịch COD"
              className="num block w-full h-10 pl-9 pr-9 rounded-xl border border-hairline bg-surface-low text-sm text-ink placeholder:font-sans placeholder:text-muted focus:bg-surface focus:border-primary outline-none transition-colors"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setDebouncedSearch('');
                  setLookupResult(null);
                  setLookupError(null);
                  setPage(1);
                }}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink transition-colors"
              >
                <X className="h-4 w-4 stroke-[1.5]" />
              </button>
            )}
          </div>

          {!isLoading && !isError && (
            <span className="text-sm text-muted whitespace-nowrap">
              <span className="num font-semibold text-ink">{total}</span> giao
              dịch COD
            </span>
          )}
        </div>
      </section>

      {/* COD List / Table */}
      {isLoading ? (
        <div className="bg-surface border border-hairline rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-low border-b border-hairline text-xs font-semibold text-muted">
                  <th className="py-3 px-3.5">Mã đơn hàng / GD</th>
                  <th className="py-3 px-3.5 text-right">Số tiền (100%)</th>
                  <th className="py-3 px-3.5">Trạng thái</th>
                  <th className="py-3 px-3.5">Thời gian</th>
                  <th className="py-3 px-3.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: 5 }).map((_, idx) => (
                  <SkeletonTableRow key={idx} columns={5} />
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : isError ? (
        <ErrorState
          title="Không thể tải danh sách giao dịch COD"
          error={error}
          onRetry={() => void refetch()}
        />
      ) : items.length === 0 ? (
        <div className="space-y-4">
          <EmptyState
            title={
              debouncedSearch
                ? 'Không tìm thấy giao dịch COD phù hợp'
                : statusTab === 'PENDING'
                  ? 'Không có giao dịch COD nào đang chờ xác nhận'
                  : 'Chưa có giao dịch COD nào'
            }
            description={
              debouncedSearch
                ? 'Thử xóa từ khóa hoặc chuyển sang tab Tất cả để kiểm tra toàn bộ lịch sử COD.'
                : 'Khi người mua chọn phương thức COD cho đơn thắng đấu giá, yêu cầu sẽ tự động xuất hiện tại đây.'
            }
            actionText={
              debouncedSearch || statusTab !== 'PENDING'
                ? 'Xem COD đang chờ'
                : undefined
            }
            onAction={
              debouncedSearch || statusTab !== 'PENDING'
                ? () => {
                    setSearchInput('');
                    setDebouncedSearch('');
                    setStatusTab('PENDING');
                    setPage(1);
                    setLookupResult(null);
                    setLookupError(null);
                  }
                : undefined
            }
          />

          {/* Helpful fallback when admin pastes an exact order UUID that may be VNPay or 404 */}
          {isExactUuidSearch && (
            <div className="bg-surface border border-hairline rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs sm:text-sm text-muted">
                Bạn vừa nhập đúng định dạng UUID đơn hàng. Kiểm tra xem đơn này
                có đang thanh toán qua <strong>VNPay</strong> hay chưa tạo thanh
                toán?
              </p>
              <button
                type="button"
                disabled={lookupLoading}
                onClick={() => void runDirectOrderLookup(debouncedSearch)}
                className="h-10 px-4 rounded-xl border border-hairline bg-surface-low hover:border-ink/40 text-xs sm:text-sm font-semibold text-ink disabled:opacity-50 transition-colors"
              >
                {lookupLoading
                  ? 'Đang kiểm tra...'
                  : 'Kiểm tra giao dịch theo mã đơn'}
              </button>
            </div>
          )}

          {lookupError && (
            <div
              className="flex items-start gap-2.5 p-4 rounded-2xl bg-danger-soft border border-danger-border text-sm text-danger-strong"
              role="alert"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 stroke-[1.75]" />
              <span>{lookupError}</span>
            </div>
          )}

          {lookupResult && (
            <div className="bg-surface border border-hairline rounded-lg p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {lookupMethod && (
                    <StatusBadge domain="paymentMethod" status={lookupMethod} />
                  )}
                  <StatusBadge
                    domain="payment"
                    status={lookupResult.payment.status}
                    showDot
                  />
                </div>
                <span className="num text-xs text-muted">
                  Mã đơn: {lookupResult.payment.orderId}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-muted">
                {lookupMethod === 'VNPAY'
                  ? 'Đơn hàng này đang sử dụng phương thức thanh toán VNPay, nên không nằm trong danh sách xác nhận thu tiền COD.'
                  : 'Giao dịch hiện không ở trạng thái chờ xác nhận thu tiền COD.'}
              </p>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div
            className={`bg-surface border border-hairline rounded-2xl overflow-hidden transition-opacity ${
              isFetching ? 'opacity-65' : 'opacity-100'
            }`}
          >
            {/* Desktop Table */}
            <div className="hidden xl:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface-low border-b border-hairline text-xs font-semibold text-muted">
                    <th className="py-3 px-3.5">Mã đơn hàng / Mã giao dịch</th>
                    <th className="py-3 px-3.5 text-right">Số tiền (100%)</th>
                    <th className="py-3 px-3.5">Trạng thái</th>
                    <th className="py-3 px-3.5">Thời gian</th>
                    <th className="py-3 px-3.5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {items.map((item) => {
                    const isPending = item.status === 'PENDING';

                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-canvas/60 transition-colors"
                      >
                        <td className="py-3.5 px-3.5 space-y-1 whitespace-nowrap">
                          <div className="flex items-center gap-1.5 text-xs">
                            <span className="text-muted">Đơn:</span>
                            <span
                              title={item.orderId}
                              className="num font-semibold text-ink"
                            >
                              {formatShortUuid(item.orderId)}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopy(item.orderId, 'mã đơn hàng')
                              }
                              aria-label={`Sao chép mã đơn hàng ${item.orderId}`}
                              className="text-muted hover:text-ink transition-colors"
                            >
                              <Copy className="h-3.5 w-3.5 stroke-[1.5]" />
                            </button>
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-muted">
                            <span>GD:</span>
                            <span title={item.id} className="num">
                              {formatShortUuid(item.id)}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopy(item.id, 'mã giao dịch')
                              }
                              aria-label={`Sao chép mã giao dịch ${item.id}`}
                              className="hover:text-ink transition-colors"
                            >
                              <Copy className="h-3.5 w-3.5 stroke-[1.5]" />
                            </button>
                          </div>
                        </td>

                        <td className="py-3.5 px-3.5 text-right whitespace-nowrap">
                          <span
                            className={`num text-sm font-bold ${
                              isPending ? 'text-primary' : 'text-ink'
                            }`}
                          >
                            {formatVnd(item.amount)}
                          </span>
                        </td>

                        <td className="py-3.5 px-3.5 whitespace-nowrap">
                          <div className="flex flex-col items-start gap-1">
                            <StatusBadge domain="paymentMethod" status="COD" />
                            <StatusBadge
                              domain="payment"
                              status={item.status}
                              showDot
                            />
                          </div>
                        </td>

                        <td className="py-3.5 px-3.5 text-xs text-muted space-y-1 whitespace-nowrap">
                          <div>
                            Tạo:{' '}
                            <span className="num text-ink">
                              {formatLocalTime(item.createdAt)}
                            </span>
                          </div>
                          {isPending && item.expiresAt && (
                            <div>
                              Hạn:{' '}
                              <span className="num text-amber font-medium">
                                {formatLocalTime(item.expiresAt)}
                              </span>
                            </div>
                          )}
                          {item.status === 'SUCCESS' && item.paidAt && (
                            <div>
                              Thu lúc:{' '}
                              <span className="num text-emerald font-medium">
                                {formatLocalTime(item.paidAt)}
                              </span>
                            </div>
                          )}
                        </td>

                        <td className="py-3.5 px-3.5 text-right whitespace-nowrap">
                          {isPending ? (
                            <button
                              type="button"
                              onClick={() => openConfirmModal(item)}
                              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                            >
                              <Banknote className="h-4 w-4 stroke-[1.75]" />
                              <span>Xác nhận thu tiền</span>
                            </button>
                          ) : item.status === 'SUCCESS' ? (
                            <span className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-emerald-strong">
                              <CheckCircle2 className="h-4 w-4 stroke-[1.75]" />
                              <span>Đã thu tiền</span>
                            </span>
                          ) : (
                            <span className="text-xs text-muted">
                              Không khả dụng
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Compact / Tablet & Mobile Cards */}
            <div className="xl:hidden divide-y divide-hairline">
              {items.map((item) => {
                const isPending = item.status === 'PENDING';
                return (
                  <div key={item.id} className="p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <StatusBadge domain="paymentMethod" status="COD" />
                        <StatusBadge
                          domain="payment"
                          status={item.status}
                          showDot
                        />
                      </div>
                      <span
                        className={`num text-base font-bold ${
                          isPending ? 'text-primary' : 'text-ink'
                        }`}
                      >
                        {formatVnd(item.amount)}
                      </span>
                    </div>

                    <div className="space-y-1 text-xs">
                      <div className="flex items-center gap-1.5">
                        <span className="text-muted">Đơn:</span>
                        <span className="num font-medium text-ink truncate">
                          {item.orderId}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopy(item.orderId, 'mã đơn hàng')
                          }
                          aria-label={`Sao chép mã đơn hàng ${item.orderId}`}
                          className="text-muted hover:text-ink shrink-0"
                        >
                          <Copy className="h-3 w-3 stroke-[1.5]" />
                        </button>
                      </div>
                      <div className="text-muted">
                        Tạo:{' '}
                        <span className="num text-ink">
                          {formatLocalTime(item.createdAt)}
                        </span>
                        {isPending && item.expiresAt && (
                          <>
                            {' · '}Hạn:{' '}
                            <span className="num text-amber">
                              {formatLocalTime(item.expiresAt)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {isPending && (
                      <button
                        type="button"
                        onClick={() => openConfirmModal(item)}
                        className="w-full h-10 px-4 rounded-xl bg-primary hover:bg-primary-hover text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Banknote className="h-4 w-4 stroke-[1.75]" />
                        <span>Xác nhận thu tiền</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-hairline">
              <p className="text-xs text-muted">
                Trang{' '}
                <span className="num font-semibold text-ink">{currentPage}</span>{' '}
                /{' '}
                <span className="num font-semibold text-ink">{totalPages}</span>{' '}
                (<span className="num">{total}</span> giao dịch)
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage(currentPage - 1)}
                  disabled={currentPage <= 1 || isFetching}
                  className="inline-flex items-center gap-1 h-9 px-3.5 rounded-xl border border-hairline bg-surface text-sm font-medium text-ink hover:border-ink/40 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft className="h-4 w-4 stroke-[1.5]" />
                  Trước
                </button>
                <button
                  type="button"
                  onClick={() => setPage(currentPage + 1)}
                  disabled={currentPage >= totalPages || isFetching}
                  className="inline-flex items-center gap-1 h-9 px-3.5 rounded-xl border border-hairline bg-surface text-sm font-medium text-ink hover:border-ink/40 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Sau
                  <ChevronRight className="h-4 w-4 stroke-[1.5]" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Confirm COD Modal */}
      {selectedCod && (
        <div
          className="fixed inset-0 z-50 bg-ink/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-cod-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !confirmCodMutation.isPending) {
              setSelectedCod(null);
            }
          }}
        >
          <div className="bg-surface border border-hairline shadow-xl rounded-2xl max-w-md w-full p-6 space-y-4">
            <h2
              id="confirm-cod-modal-title"
              className="text-lg font-bold text-ink"
            >
              Xác nhận đã thu đủ tiền COD
            </h2>
            <p className="text-xs sm:text-sm text-muted leading-relaxed">
              Chỉ xác nhận sau khi đơn vị vận chuyển/bạn đã thu đủ 100% tiền
              mặt. Đơn hàng sẽ chuyển ngay sang trạng thái{' '}
              <strong className="text-ink">Đã thanh toán</strong>.
            </p>

            <div className="p-3.5 rounded-lg bg-canvas border border-hairline space-y-2 text-xs">
              {selectedOrderTitle && (
                <div className="flex justify-between gap-2">
                  <span className="text-muted shrink-0">Sản phẩm:</span>
                  <span className="font-semibold text-ink text-right truncate">
                    {selectedOrderTitle}
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <span className="text-muted shrink-0">Mã đơn hàng:</span>
                <span className="num font-medium text-ink truncate">
                  {selectedCod.orderId}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted shrink-0">Mã giao dịch:</span>
                <span className="num font-medium text-ink truncate">
                  {selectedCod.id}
                </span>
              </div>
              <div className="flex justify-between gap-2 pt-1.5 border-t border-hairline">
                <span className="text-muted shrink-0">
                  Số tiền thu (100%):
                </span>
                <span className="num text-base font-bold text-primary">
                  {formatVnd(selectedCod.amount)}
                </span>
              </div>
            </div>

            {confirmError && (
              <div
                className="p-3.5 rounded-xl bg-danger-soft border border-danger-border text-sm text-danger-strong"
                role="alert"
              >
                {confirmError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setSelectedCod(null)}
                disabled={confirmCodMutation.isPending}
                className="h-10 px-4 rounded-xl border border-hairline bg-surface text-sm font-medium text-ink hover:border-ink/40 disabled:opacity-50 transition-colors"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmCod()}
                disabled={confirmCodMutation.isPending}
                className="h-10 px-4 rounded-xl bg-primary hover:bg-primary-hover text-white text-sm font-semibold disabled:opacity-50 transition-colors"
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
