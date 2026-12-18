import React from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';

export interface DeleteProductModalProps {
  isOpen: boolean;
  productTitle: string;
  isDeleting?: boolean;
  errorMessage?: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export const DeleteProductModal: React.FC<DeleteProductModalProps> = ({
  isOpen,
  productTitle,
  isDeleting = false,
  errorMessage,
  onCancel,
  onConfirm,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/40"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-product-modal-title"
    >
      <div className="w-full max-w-md bg-surface rounded-2xl border border-hairline shadow-xl overflow-hidden">
        <div className="flex items-start justify-between p-5 border-b border-hairline">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-danger-soft border border-danger-border text-danger-strong">
              <AlertTriangle className="h-5 w-5 stroke-[1.75]" />
            </div>
            <div>
              <h3
                id="delete-product-modal-title"
                className="text-base sm:text-lg font-bold text-ink"
              >
                Xác nhận xóa sản phẩm
              </h3>
              <p className="text-xs sm:text-sm text-muted">
                Hành động này không thể hoàn tác
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCancel}
            disabled={isDeleting}
            aria-label="Đóng hộp thoại"
            className="p-1.5 text-muted hover:text-ink rounded-lg transition-colors disabled:opacity-50"
          >
            <X className="h-4 w-4 stroke-[1.5]" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          <p className="text-sm text-muted leading-relaxed">
            Bạn có chắc chắn muốn xóa sản phẩm{' '}
            <span className="font-semibold text-ink">
              &ldquo;{productTitle}&rdquo;
            </span>
            ? Dữ liệu sản phẩm và danh sách ảnh sẽ bị xóa khỏi hệ thống.
          </p>

          {errorMessage && (
            <div
              className="p-3.5 rounded-xl bg-danger-soft border border-danger-border text-xs sm:text-sm text-danger-strong"
              role="alert"
            >
              {errorMessage}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 px-5 py-4 bg-surface-low border-t border-hairline">
          <button
            type="button"
            onClick={onCancel}
            disabled={isDeleting}
            className="h-10 px-4 rounded-xl border border-outline bg-surface hover:border-primary text-sm font-semibold text-ink transition-colors disabled:opacity-50"
          >
            Hủy bỏ
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isDeleting}
            className="h-10 px-4 rounded-xl bg-danger-strong hover:bg-danger-strong/90 text-white text-sm font-bold inline-flex items-center gap-1.5 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <Trash2 className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>{isDeleting ? 'Đang xóa...' : 'Xóa sản phẩm'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
