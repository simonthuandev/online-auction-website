import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import type { DepositStatus, SavedCard } from '@/api/payment.api';
import { formatVnd } from '@/lib/money';
import { formatLocalTime } from '@/lib/time';
import { EmptyState, ErrorState, StatusBadge } from '@/components/common';
import { AddCardModal } from './components/AddCardModal';
import {
  useDeleteSavedCard,
  useMyDeposits,
  useSavedCards,
} from './hooks/useSavedCards';
import {
  ChevronLeft,
  ChevronRight,
  CreditCard,
  ExternalLink,
  History,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';

const DEPOSIT_FILTER_OPTIONS: Array<{
  label: string;
  value?: DepositStatus;
}> = [
  { label: 'Tất cả', value: undefined },
  { label: 'Đang giữ cọc', value: 'HELD' },
  { label: 'Đã khấu trừ', value: 'APPLIED' },
  { label: 'Đã hoàn cọc', value: 'REFUNDED' },
  { label: 'Đã tịch thu', value: 'FORFEITED' },
];

export const PaymentMethodsPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'cards' | 'deposits'>('cards');
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [cardToDelete, setCardToDelete] = useState<SavedCard | null>(null);
  const [depositStatus, setDepositStatus] = useState<DepositStatus | undefined>(
    undefined
  );
  const [depositPage, setDepositPage] = useState(1);

  const {
    data: cardList,
    isLoading: isLoadingCards,
    isError: isCardsError,
    error: cardsError,
    refetch: refetchCards,
  } = useSavedCards(activeTab === 'cards');

  const deleteCardMutation = useDeleteSavedCard();

  const {
    data: depositPageData,
    isLoading: isLoadingDeposits,
    isError: isDepositsError,
    error: depositsError,
    refetch: refetchDeposits,
  } = useMyDeposits(
    { page: depositPage, pageSize: 10, status: depositStatus },
    activeTab === 'deposits'
  );

  const cards = cardList?.items ?? [];
  const deposits = depositPageData?.items ?? [];
  const depositTotal = depositPageData?.total ?? 0;
  const depositTotalPages = Math.max(1, Math.ceil(depositTotal / 10));

  const handleConfirmDeleteCard = async () => {
    if (!cardToDelete) return;
    try {
      await deleteCardMutation.mutateAsync(cardToDelete.id);
      toast.success(`Đã gỡ thẻ •••• ${cardToDelete.last4}`);
      setCardToDelete(null);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Không thể gỡ thẻ lúc này.'
      );
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-primary-container text-primary">
            <CreditCard className="h-6 w-6 stroke-[1.5]" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-ink">
              Phương thức thanh toán & Đặt cọc
            </h1>
            <p className="text-xs sm:text-sm text-muted">
              Quản lý thẻ thanh toán đã lưu (demo) và theo dõi lịch sử tiền cọc đấu giá
            </p>
          </div>
        </div>

        {activeTab === 'cards' && (
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs sm:text-sm font-semibold transition"
          >
            <Plus className="h-4 w-4" />
            Thêm thẻ mới
          </button>
        )}
      </div>

      {/* Tabs */}
      <div
        className="flex items-center gap-2 bg-surface border border-hairline rounded-2xl p-1.5"
        role="tablist"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'cards'}
          onClick={() => setActiveTab('cards')}
          className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition ${
            activeTab === 'cards'
              ? 'bg-primary text-white'
              : 'text-muted hover:text-ink hover:bg-surface-low'
          }`}
        >
          <CreditCard className="h-4 w-4" />
          Thẻ đã lưu ({cards.length})
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'deposits'}
          onClick={() => setActiveTab('deposits')}
          className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold transition ${
            activeTab === 'deposits'
              ? 'bg-primary text-white'
              : 'text-muted hover:text-ink hover:bg-surface-low'
          }`}
        >
          <History className="h-4 w-4" />
          Lịch sử đặt cọc
        </button>
      </div>

      {/* Tab 1: Saved Cards */}
      {activeTab === 'cards' && (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-surface-low border border-hairline text-xs text-muted">
            <ShieldCheck className="h-4 w-4 text-primary shrink-0 mt-0.5" />
            <span>
              Thẻ thanh toán dùng cho môi trường Demo: hệ thống chỉ lưu thông tin đã che (hãng thẻ, 4 số cuối, tên chủ thẻ, ngày hết hạn). Tuyệt đối không lưu đầy đủ 16 số thẻ hay mã CVV.
            </span>
          </div>

          {isLoadingCards && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 animate-pulse">
              {[1, 2].map((n) => (
                <div
                  key={n}
                  className="h-36 bg-surface border border-hairline rounded-2xl p-5"
                />
              ))}
            </div>
          )}

          {!isLoadingCards && isCardsError && (
            <ErrorState
              title="Không thể tải danh sách thẻ"
              message={
                cardsError instanceof Error ? cardsError.message : undefined
              }
              onRetry={() => void refetchCards()}
            />
          )}

          {!isLoadingCards && !isCardsError && cards.length === 0 && (
            <EmptyState
              title="Chưa có thẻ nào được lưu"
              description="Thêm thẻ demo để đặt cọc tham gia các phiên đấu giá và thanh toán đơn hàng nhanh chóng."
              actionText="Thêm thẻ mới"
              onAction={() => setAddModalOpen(true)}
            />
          )}

          {!isLoadingCards && !isCardsError && cards.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {cards.map((card) => (
                <div
                  key={card.id}
                  className="bg-surface border border-hairline rounded-2xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-surface-low border border-hairline text-ink">
                          {card.cardBrand}
                        </span>
                        {card.isDefault && (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-soft text-emerald-strong border border-emerald-border">
                            Mặc định
                          </span>
                        )}
                      </div>
                      <p className="num text-lg font-extrabold text-ink pt-1">
                        •••• •••• •••• {card.last4}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setCardToDelete(card)}
                      aria-label={`Gỡ thẻ đuôi ${card.last4}`}
                      className="p-2 rounded-xl border border-danger-border text-danger-strong hover:bg-danger-soft transition"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between text-xs text-muted pt-3 border-t border-hairline">
                    <span className="font-semibold text-ink truncate max-w-[180px]">
                      {card.cardHolderName}
                    </span>
                    <span className="num">
                      Hết hạn {String(card.expiryMonth).padStart(2, '0')}/
                      {card.expiryYear}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Deposit History */}
      {activeTab === 'deposits' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {DEPOSIT_FILTER_OPTIONS.map((opt) => {
              const selected = depositStatus === opt.value;
              return (
                <button
                  key={opt.label}
                  type="button"
                  onClick={() => {
                    setDepositStatus(opt.value);
                    setDepositPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition ${
                    selected
                      ? 'bg-primary text-white border-primary'
                      : 'bg-surface text-muted border-hairline hover:text-ink'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          {isLoadingDeposits && (
            <div className="space-y-3 animate-pulse">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-24 bg-surface border border-hairline rounded-2xl p-4"
                />
              ))}
            </div>
          )}

          {!isLoadingDeposits && isDepositsError && (
            <ErrorState
              title="Không thể tải lịch sử đặt cọc"
              message={
                depositsError instanceof Error
                  ? depositsError.message
                  : undefined
              }
              onRetry={() => void refetchDeposits()}
            />
          )}

          {!isLoadingDeposits && !isDepositsError && deposits.length === 0 && (
            <EmptyState
              title="Chưa có giao dịch đặt cọc nào"
              description="Khi bạn nộp tiền cọc tham gia các phiên đấu giá yêu cầu cọc, lịch sử sẽ hiển thị tại đây."
            />
          )}

          {!isLoadingDeposits && !isDepositsError && deposits.length > 0 && (
            <div className="space-y-3">
              {deposits.map((dep) => (
                <div
                  key={dep.id}
                  className="bg-surface border border-hairline rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge domain="deposit" status={dep.status} size="sm" />
                      <span className="num text-xs text-muted">
                        {dep.cardBrand} •••• {dep.cardLast4}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                      <span>
                        Giữ cọc lúc:{' '}
                        <strong className="text-ink">
                          {formatLocalTime(dep.heldAt)}
                        </strong>
                      </span>
                      {dep.settledAt && (
                        <span>
                          Đối soát lúc:{' '}
                          <strong className="text-ink">
                            {formatLocalTime(dep.settledAt)}
                          </strong>
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      <Link
                        to={`/auctions/${dep.auctionId}`}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                      >
                        Xem phiên đấu giá
                        <ExternalLink className="h-3 w-3" />
                      </Link>

                      {dep.orderId && (
                        <Link
                          to={`/orders/${dep.orderId}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-strong hover:underline"
                        >
                          Xem đơn hàng
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      )}
                    </div>
                  </div>

                  <div className="text-left sm:text-right shrink-0">
                    <span className="block text-[11px] text-muted uppercase tracking-wider">
                      Tiền cọc
                    </span>
                    <span className="num text-lg font-extrabold text-ink">
                      {formatVnd(dep.amount ?? '0')}
                    </span>
                  </div>
                </div>
              ))}

              {depositTotalPages > 1 && (
                <div className="flex items-center justify-between pt-3 border-t border-hairline text-xs text-muted">
                  <span>
                    Trang <strong className="text-ink">{depositPage}</strong> /{' '}
                    <strong className="text-ink">{depositTotalPages}</strong>
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={depositPage <= 1}
                      onClick={() => setDepositPage((p) => Math.max(1, p - 1))}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-hairline bg-surface hover:bg-surface-low disabled:opacity-40"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" /> Trước
                    </button>
                    <button
                      type="button"
                      disabled={depositPage >= depositTotalPages}
                      onClick={() =>
                        setDepositPage((p) => Math.min(depositTotalPages, p + 1))
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-hairline bg-surface hover:bg-surface-low disabled:opacity-40"
                    >
                      Sau <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Add Card Modal */}
      <AddCardModal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
      />

      {/* Delete Card Confirmation Modal */}
      {cardToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm bg-surface border border-hairline rounded-2xl shadow-xl p-5 space-y-4">
            <h3 className="text-base font-bold text-ink">
              Xác nhận gỡ thẻ thanh toán
            </h3>
            <p className="text-xs sm:text-sm text-muted">
              Bạn có chắc chắn muốn gỡ thẻ{' '}
              <strong className="text-ink">
                {cardToDelete.cardBrand} •••• {cardToDelete.last4}
              </strong>
              ? Các phiên đấu giá đã nộp cọc bằng thẻ này không bị ảnh hưởng.
            </p>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setCardToDelete(null)}
                disabled={deleteCardMutation.isPending}
                className="px-4 py-2 rounded-xl border border-outline text-xs font-semibold text-ink hover:bg-surface-low"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDeleteCard()}
                disabled={deleteCardMutation.isPending}
                className="px-4 py-2 rounded-xl bg-danger-strong text-white text-xs font-semibold hover:opacity-90 disabled:opacity-60"
              >
                {deleteCardMutation.isPending ? 'Đang gỡ...' : 'Gỡ thẻ'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
