import React, { useState } from 'react';
import { toast } from 'sonner';
import type { SavedCard } from '@/api/payment.api';
import { ApiError } from '@/api/client';
import { useAddSavedCard } from '../hooks/useSavedCards';
import { AlertCircle, CreditCard, Sparkles, X } from 'lucide-react';

export interface AddCardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (card: SavedCard) => void;
}

export const AddCardModal: React.FC<AddCardModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const addCardMutation = useAddSavedCard();

  const currentYear = new Date().getFullYear();
  const [cardNumber, setCardNumber] = useState('');
  const [cardHolderName, setCardHolderName] = useState('');
  const [expiryMonth, setExpiryMonth] = useState('12');
  const [expiryYear, setExpiryYear] = useState(String(currentYear + 2));
  const [isDefault, setIsDefault] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleFillDemoCard = () => {
    setCardNumber('4111111111114242');
    setCardHolderName('NGUYEN VAN DEMO');
    setExpiryMonth('12');
    setExpiryYear(String(currentYear + 2));
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const digits = cardNumber.replace(/\D/g, '');
    if (digits.length < 13 || digits.length > 19) {
      setErrorMsg('Số thẻ demo phải gồm 13–19 chữ số.');
      return;
    }

    const cleanHolder = cardHolderName.trim();
    if (cleanHolder.length < 2 || cleanHolder.length > 100) {
      setErrorMsg('Tên chủ thẻ phải từ 2–100 ký tự.');
      return;
    }

    const monthNum = parseInt(expiryMonth, 10);
    const yearNum = parseInt(expiryYear, 10);
    if (!Number.isInteger(monthNum) || monthNum < 1 || monthNum > 12) {
      setErrorMsg('Tháng hết hạn không hợp lệ (1–12).');
      return;
    }
    if (!Number.isInteger(yearNum) || yearNum < currentYear || yearNum > currentYear + 25) {
      setErrorMsg(`Năm hết hạn phải từ ${currentYear} trở đi.`);
      return;
    }

    try {
      const created = await addCardMutation.mutateAsync({
        cardNumber: digits,
        cardHolderName: cleanHolder,
        expiryMonth: monthNum,
        expiryYear: yearNum,
        isDefault,
      });

      toast.success(`Đã thêm thẻ ${created.cardBrand} •••• ${created.last4}`);
      setCardNumber('');
      setCardHolderName('');
      onSuccess?.(created);
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message || 'Không thể lưu thẻ. Vui lòng kiểm tra lại.');
      } else if (err instanceof Error) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Không thể kết nối đến máy chủ.');
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-card-modal-title"
    >
      <div className="w-full max-w-md bg-surface border border-hairline rounded-2xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-hairline bg-surface-low">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-primary-container text-primary">
              <CreditCard className="h-4 w-4" />
            </div>
            <div>
              <h3 id="add-card-modal-title" className="text-base font-bold text-ink">
                Thêm thẻ thanh toán (Demo)
              </h3>
              <p className="text-xs text-muted">
                Hệ thống chỉ lưu 4 số cuối (last4) đã che, không lưu CVV.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={addCardMutation.isPending}
            aria-label="Đóng hộp thoại"
            className="p-1.5 text-muted hover:text-ink rounded-lg transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleFillDemoCard}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-primary-container text-on-primary-container hover:opacity-90 transition"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Điền nhanh thẻ Demo Visa
            </button>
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

          <div className="space-y-1.5">
            <label htmlFor="card-number" className="block text-xs font-semibold text-ink">
              Số thẻ (13–19 chữ số) <span className="text-danger-strong">*</span>
            </label>
            <input
              id="card-number"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              value={cardNumber}
              onChange={(e) => setCardNumber(e.target.value)}
              placeholder="4111 1111 1111 4242"
              className="num block w-full px-3.5 py-2.5 text-sm rounded-xl border border-outline bg-surface text-ink focus:border-primary focus:ring-2 focus:ring-primary/15 outline-none transition"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="card-holder" className="block text-xs font-semibold text-ink">
              Tên chủ thẻ (không dấu) <span className="text-danger-strong">*</span>
            </label>
            <input
              id="card-holder"
              type="text"
              autoComplete="off"
              value={cardHolderName}
              onChange={(e) => setCardHolderName(e.target.value.toUpperCase())}
              placeholder="NGUYEN VAN A"
              className="block w-full px-3.5 py-2.5 text-sm rounded-xl border border-outline bg-surface text-ink focus:border-primary focus:ring-2 focus:ring-primary/15 outline-none transition"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="card-exp-month" className="block text-xs font-semibold text-ink">
                Tháng hết hạn <span className="text-danger-strong">*</span>
              </label>
              <select
                id="card-exp-month"
                value={expiryMonth}
                onChange={(e) => setExpiryMonth(e.target.value)}
                className="num block w-full px-3 py-2.5 text-sm rounded-xl border border-outline bg-surface text-ink focus:border-primary outline-none"
              >
                {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => (
                  <option key={m} value={String(m)}>
                    {String(m).padStart(2, '0')}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="card-exp-year" className="block text-xs font-semibold text-ink">
                Năm hết hạn <span className="text-danger-strong">*</span>
              </label>
              <select
                id="card-exp-year"
                value={expiryYear}
                onChange={(e) => setExpiryYear(e.target.value)}
                className="num block w-full px-3 py-2.5 text-sm rounded-xl border border-outline bg-surface text-ink focus:border-primary outline-none"
              >
                {Array.from({ length: 15 }, (_, idx) => currentYear + idx).map((y) => (
                  <option key={y} value={String(y)}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex items-center gap-2.5 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={isDefault}
              onChange={(e) => setIsDefault(e.target.checked)}
              className="h-4 w-4 rounded border-outline text-primary focus:ring-primary"
            />
            <span className="text-xs font-medium text-ink">
              Đặt làm thẻ thanh toán mặc định
            </span>
          </label>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-hairline">
            <button
              type="button"
              onClick={onClose}
              disabled={addCardMutation.isPending}
              className="px-4 py-2 rounded-xl border border-outline bg-surface text-xs font-semibold text-ink hover:bg-surface-low transition"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={addCardMutation.isPending}
              className="px-4 py-2 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-semibold transition disabled:opacity-60"
            >
              {addCardMutation.isPending ? 'Đang lưu...' : 'Lưu thẻ'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

