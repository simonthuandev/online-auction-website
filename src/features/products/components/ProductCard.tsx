import React from 'react';
import { Link } from 'react-router-dom';
import type { Product } from '@/contracts/api.generated';
import { AppImage } from '@/components/common';
import { StatusBadge } from './StatusBadge';
import { ConditionBadge } from './ConditionBadge';
import { ArrowRight, FileCheck2, Tag } from 'lucide-react';

export interface ProductCardProps {
  product: Product;
}

export const DEFAULT_PRODUCT_PLACEHOLDER =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 24 24" fill="none" stroke="%235C5C58" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>';

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const primaryImage =
    product.images?.find((img) => img.isPrimary)?.url ||
    product.images?.[0]?.url;

  return (
    <article className="group flex flex-col bg-surface border border-hairline rounded-lg overflow-hidden hover:border-ink transition-colors">
      <Link
        to={`/products/${product.id}`}
        className="relative block aspect-[4/3] overflow-hidden bg-stone border-b border-hairline"
        tabIndex={-1}
      >
        <AppImage
          src={primaryImage}
          alt={product.title ?? 'Sản phẩm'}
          variant="product"
          className="h-full w-full object-cover"
        />

        <div className="absolute top-3 left-3">
          <ConditionBadge condition={product.condition} size="sm" />
        </div>
        <div className="absolute top-3 right-3">
          <StatusBadge status={product.status} size="sm" />
        </div>
      </Link>

      <div className="flex flex-col flex-1 p-4 justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs text-muted font-medium">
            <span className="inline-flex items-center gap-1.5 truncate min-w-0">
              <Tag className="h-3.5 w-3.5 shrink-0 stroke-[1.5]" />
              <span className="truncate">
                {product.category?.name ?? 'Chưa phân loại'}
              </span>
            </span>
            {product.appraisal?.documentUrl && (
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#EAF5EE] border border-[#CBE5D4] text-[10px] font-semibold text-emerald shrink-0">
                <FileCheck2 className="h-3 w-3 stroke-[1.75]" />
                <span>Thẩm định</span>
              </span>
            )}
          </div>

          <h3 className="font-semibold text-ink line-clamp-2 text-sm sm:text-base leading-snug group-hover:text-vermilion transition-colors">
            <Link
              to={`/products/${product.id}`}
              className="outline-hidden focus:underline"
            >
              {product.title ?? 'Chưa có tiêu đề'}
            </Link>
          </h3>

          <p className="text-xs text-muted line-clamp-2 leading-relaxed">
            {product.description || 'Chưa có mô tả chi tiết cho sản phẩm này.'}
          </p>
        </div>

        <div className="pt-3 border-t border-hairline flex items-center justify-between gap-2">
          <Link
            to={`/products/${product.id}`}
            className="text-xs font-semibold text-ink group-hover:text-vermilion inline-flex items-center gap-1 transition-colors"
          >
            <span>Xem chi tiết</span>
            <ArrowRight className="h-3.5 w-3.5 stroke-[1.5]" />
          </Link>

          {product.images && product.images.length > 1 && (
            <span className="num text-[11px] text-muted">
              {product.images.length} ảnh
            </span>
          )}
        </div>
      </div>
    </article>
  );
};
