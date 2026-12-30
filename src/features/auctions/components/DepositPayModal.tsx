import React, { useState } from 'react';
import { toast } from 'sonner';
import { formatVnd } from '@/lib/money';
import { generateIdempotencyKey } from '@/lib/idempotency';
import { ApiError } from '@/api/client';
import { AddCardModal } from '@/features/payments/components/AddCardModal';
import {
  useCreateDeposit,
  useSavedCards,
} from '@/features/payments/hooks/useSavedCards';
import {
  AlertCircle,
  CheckCircle2,
  Plus,
  ShieldCheck,
  X,
} from 'lucide-react';

export interface DepositPayModalProps {
  isOpen: boolean;
  auctionId: string;
  depositAmount: string;
  depositPercent?: number;
  onClose: () => void;
  onSuccess?: () => void;
}

export const DepositPayModal: React.FC<DepositPayModalProps> = ({
  isOpen,
  auctionId,
  depositAmount,
  depositPercent,
  onClose,
  onSuccess,
}) => {
  const { data: cardList, isLoading: isLoadingCards } = useSavedCards(isOpen);
  const createDepositMutation = useCreateDeposit();

  const cards = cardList?.items ?? [];
  const defaultCardId =
    cards.find((c) => c.isDefault)?.id ?? cards[0]?.id ?? '';

  const [selectedCardId, setSelectedCardId] = useState<string>('');
  const [addCardOpen, setAddCardOpen] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(() =>
    generateIdempotencyKey()
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const activeCardId = selectedCardId || defaultCardId;

  const handlePayDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (createDepositMutation.isPending) return;
    setErrorMsg(null);

    if (!activeCardId) {
      setErrorMsg('Vui lòng chọn hoặc thêm một thẻ thanh toán để nộp cọc.');
      return;
    }

    try {
      await createDepositMutation.mutateAsync({
        input: { auctionId, cardId: activeCardId },
        idempotencyKey,
      });
      setIdempotencyKey(generateIdempotencyKey());
      toast.success('Đã nộp tiền cọc thành công! Bạn đã mở khóa quyền đặt giá.');
      onSuccess?.();
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.statusCode === 409) {
          toast.info('Bạn đã nộp cọc cho phiên đấu giá này trước đó.');
          onSuccess?.();
          onClose();
          return;
        }
        setErrorMsg(err.message || 'Không thể thanh toán cọc lúc này.');
        setIdempotencyKey(generateIdempotencyKey());
      } else if (err instanceof Error) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Không thể kết nối đến máy chủ. Vui lòng thử lại.');
      }
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        aria-labelledby="deposit-pay-modal-title"
      >
        <div className="w-full max-w-md bg-surface border border-hairline rounded-2xl shadow-xl overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-hairline bg-surface-low">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-primary-container text-primary">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div>
                <h3
                  id="deposit-pay-modal-title"
                  className="text-base font-bold text-ink"
                >
                  Nộp tiền cọc tham gia đấu giá
                </h3>
                <p className="text-xs text-muted">
                  Hoàn lại 100% nếu bạn không thắng phiên
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={createDepositMutation.isPending}
              aria-label="Đóng hộp thoại"
              className="p-1.5 text-muted hover:text-ink rounded-lg transition"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <form onSubmit={handlePayDeposit} className="p-5 space-y-4">
            <div className="p-4 rounded-xl bg-amber-soft border border-amber-border flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-amber-strong">
                  Số tiền cọc yêu cầu{' '}
                  {depositPercent ? `(${depositPercent}%)` : ''}
                </p>
                <p className="text-[11px] text-amber-strong/80 mt-0.5">
                  Sẽ được khấu trừ vào tổng tiền nếu bạn thắng
                </p>
              </div>
              <span className="num text-xl font-extrabold text-amber-strong">
                {formatVnd(depositAmount)}
              </span>
            </div>

            {errorMsg && (
              <div
                className="flex items-start gap-2 p-3 rounded-xl bg-danger-soft border border-danger-border text-xs text-danger-strong"
                role="alert"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-ink">
                  Chọn thẻ thanh toán đã lưu
                </span>
                <button
                  type="button"
                  onClick={() => setAddCardOpen(true)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Thêm thẻ mới
                </button>
              </div>

              {isLoadingCards ? (
                <div className="h-16 rounded-xl bg-surface-low animate-pulse" />
              ) : cards.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed border-outline text-center space-y-2">
                  <p className="text-xs text-muted">
                    Bạn chưa lưu thẻ nào. Hãy thêm một thẻ demo để nộp cọc.
                  </p>
                  <button
                    type="button"
                    onClick={() => setAddCardOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-semibold"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Thêm thẻ Demo
                  </button>
                </div>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {cards.map((card) => {
                    const isSelected = activeCardId === card.id;
                    return (
                      <label
                        key={card.id}
                        className={`flex items-center justify-between gap-3 p-3 rounded-xl border cursor-pointer transition ${
                          isSelected
                            ? 'border-primary bg-primary-container/30'
                            : 'border-hairline hover:border-ink/40'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <input
                            type="radio"
                            name="depositCard"
                            value={card.id}
                            checked={isSelected}
                            onChange={() => {
                              setSelectedCardId(card.id);
                              setErrorMsg(null);
                            }}
                            className="h-4 w-4 text-primary"
                          />
                          <div className="min-w-0">
                            <p className="num text-xs font-bold text-ink">
                              {card.cardBrand} •••• {card.last4}
                            </p>
                            <p className="text-[11px] text-muted truncate">
                              {card.cardHolderName} ·{' '}
                              {String(card.expiryMonth).padStart(2, '0')}/
                              {card.expiryYear}
                            </p>
                          </div>
                        </div>
                        {card.isDefault && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-soft text-emerald-strong">
                            Mặc định
                          </span>
                        )}
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-hairline">
              <button
                type="button"
                onClick={onClose}
                disabled={createDepositMutation.isPending}
                className="px-4 py-2 rounded-xl border border-outline text-xs font-semibold text-ink hover:bg-surface-low"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={createDepositMutation.isPending || !activeCardId}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-semibold disabled:opacity-50"
              >
                {createDepositMutation.isPending ? (
                  <span>Đang xử lý...</span>
                ) : (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>
                      Nộp cọc {formatVnd(depositAmount)}
                    </span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>

      <AddCardModal
        isOpen={addCardOpen}
        onClose={() => setAddCardOpen(false)}
        onSuccess={(newCard) => {
          setSelectedCardId(newCard.id);
          setErrorMsg(null);
        }}
      />
    </>
  );
};
