import React, { useEffect } from 'react';
import { Loader2, Trash2, X } from 'lucide-react';

export interface ClearNotificationsModalProps {
  isOpen: boolean;
  isSubmitting: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export const ClearNotificationsModal: React.FC<
  ClearNotificationsModalProps
> = ({ isOpen, isSubmitting, onConfirm, onClose }) => {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-ink/45"
      role="dialog"
      aria-modal="true"
      aria-labelledby="clear-notifications-title"
      onClick={(event) => {
        if (event.target === event.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-sm bg-surface rounded-lg border border-ink p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-vermilion/10 border border-vermilion/25 text-vermilion shrink-0">
              <Trash2 className="h-4 w-4 stroke-[1.5]" />
            </div>
            <h2
              id="clear-notifications-title"
              className="text-base font-bold text-ink"
            >
              Xóa tất cả thông báo?
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Đóng"
            className="p-1 text-muted hover:text-ink rounded transition-colors disabled:opacity-40"
          >
            <X className="h-4 w-4 stroke-[1.5]" />
          </button>
        </div>

        <p className="text-xs sm:text-sm text-muted leading-relaxed">
          Toàn bộ thông báo hiện có trong hộp thư của bạn sẽ bị xóa vĩnh viễn và
          không thể khôi phục.
        </p>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="h-9 px-3.5 rounded-lg border border-hairline bg-surface text-xs font-semibold text-ink hover:border-ink transition-colors disabled:opacity-50"
          >
            Hủy bỏ
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isSubmitting}
            className="h-9 px-4 rounded-lg bg-vermilion hover:bg-vermilion/90 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin stroke-[1.5]" />
                <span>Đang xóa...</span>
              </>
            ) : (
              <span>Xóa tất cả</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
