import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import type { Product } from '@/contracts/api.generated';
import { ProductGallery } from '../../components/ProductGallery';
import { StatusBadge } from '../../components/StatusBadge';
import { ConditionBadge } from '../../components/ConditionBadge';
import { isProductEditable } from '../utils/productFormHelpers';
import { Edit, ExternalLink, Gavel, Lock, Tag, X } from 'lucide-react';

export interface SellerProductPreviewModalProps {
  product: Product | null;
  onClose: () => void;
}

export const SellerProductPreviewModal: React.FC<
  SellerProductPreviewModalProps
> = ({ product, onClose }) => {
  useEffect(() => {
    if (!product) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [product, onClose]);

  if (!product) return null;

  const editability = isProductEditable(product.status);
  const canEdit = editability.editable;
  const canCreateAuction = product.status === 'READY';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/45"
      role="dialog"
      aria-modal="true"
      aria-labelledby="seller-product-preview-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-3xl max-h-[90vh] bg-surface rounded-lg border border-ink overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-hairline shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <h2
              id="seller-product-preview-title"
              className="text-base font-bold text-ink truncate"
            >
              Xem nhanh sản phẩm
            </h2>
            <StatusBadge status={product.status} size="sm" />
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng xem nhanh sản phẩm"
            className="p-1.5 rounded-lg border border-transparent hover:border-hairline text-muted hover:text-ink transition-colors shrink-0"
          >
            <X className="h-4 w-4 stroke-[1.5]" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 sm:p-6 overflow-y-auto custom-scrollbar">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            {/* Gallery */}
            <div className="md:col-span-6">
              <ProductGallery
                images={product.images}
                productTitle={product.title}
              />
            </div>

            {/* Info */}
            <div className="md:col-span-6 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={product.status} size="md" />
                <ConditionBadge condition={product.condition} size="md" />
                {product.category?.name && (
                  <span className="inline-flex items-center gap-1 text-xs text-ink font-medium bg-stone border border-hairline px-2.5 py-1 rounded">
                    <Tag className="h-3.5 w-3.5 text-muted stroke-[1.5]" />
                    {product.category.name}
                  </span>
                )}
              </div>

              <h3 className="text-lg sm:text-xl font-bold tracking-[-0.02em] text-ink leading-snug">
                {product.title ?? 'Chưa có tiêu đề'}
              </h3>

              <div className="bg-canvas border border-hairline rounded-lg p-4 space-y-2">
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Mô tả chi tiết sản phẩm
                </span>
                <p className="text-sm text-ink whitespace-pre-line leading-relaxed">
                  {product.description || 'Chưa có mô tả cho sản phẩm này.'}
                </p>
              </div>

              {!canEdit && editability.reason && (
                <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-[#FBF0E4] border border-[#EED1B3] text-xs text-ink">
                  <Lock className="h-4 w-4 text-amber shrink-0 mt-0.5 stroke-[1.5]" />
                  <p className="leading-relaxed">{editability.reason}</p>
                </div>
              )}

              {product.status === 'DRAFT' && (
                <div className="p-3.5 rounded-lg bg-[#FBF0E4] border border-[#EED1B3] text-xs text-amber leading-relaxed">
                  Sản phẩm đang ở trạng thái Bản nháp. Bấm{' '}
                  <strong>Chỉnh sửa</strong> và chọn{' '}
                  <strong>Công khai lên sàn</strong> để có thể mở phiên đấu giá.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 bg-stone/50 border-t border-hairline flex flex-wrap items-center justify-between gap-3 shrink-0">
          <Link
            to={`/products/${product.id}`}
            onClick={onClose}
            className="text-xs font-medium text-muted hover:text-ink inline-flex items-center gap-1.5 transition-colors"
          >
            <ExternalLink className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>Mở trang công khai</span>
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-lg border border-hairline bg-surface hover:border-ink text-xs font-medium text-ink transition-colors"
            >
              Đóng
            </button>

            {canEdit ? (
              <Link
                to={`/seller/products/${product.id}/edit`}
                onClick={onClose}
                className="h-9 px-4 rounded-lg border border-hairline bg-surface hover:border-ink text-xs font-semibold text-ink inline-flex items-center gap-1.5 transition-colors"
              >
                <Edit className="h-3.5 w-3.5 stroke-[1.5]" />
                <span>Chỉnh sửa</span>
              </Link>
            ) : (
              <button
                type="button"
                disabled
                title={editability.reason}
                className="h-9 px-4 rounded-lg border border-hairline bg-stone text-xs font-medium text-muted inline-flex items-center gap-1.5 cursor-not-allowed"
              >
                <Edit className="h-3.5 w-3.5 stroke-[1.5]" />
                <span>Chỉnh sửa</span>
              </button>
            )}

            {canCreateAuction && (
              <Link
                to={`/seller/auctions/new?productId=${product.id}`}
                onClick={onClose}
                className="h-9 px-4 rounded-lg bg-vermilion hover:bg-vermilion/90 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <Gavel className="h-3.5 w-3.5 stroke-[1.5]" />
                <span>Tạo đấu giá</span>
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
