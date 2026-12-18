import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Product } from '@/contracts/api.generated';
import { MarkdownContent } from '@/components/common';
import { AppraisalDocumentViewer } from './AppraisalDocumentViewer';
import { ExternalLink, FileCheck2, FileText } from 'lucide-react';

export interface ProductDetailsTabsProps {
  product: Product;
  mode: 'compact' | 'full';
  initialTab?: 'description' | 'appraisal';
  hideCompactTitle?: boolean;
}

export const ProductDetailsTabs: React.FC<ProductDetailsTabsProps> = ({
  product,
  mode,
  initialTab = 'description',
  hideCompactTitle = false,
}) => {
  const hasAppraisal = Boolean(product.appraisal?.documentUrl);
  const [selectedTab, setSelectedTab] = useState<'description' | 'appraisal'>(
    () => (initialTab === 'appraisal' && hasAppraisal ? 'appraisal' : 'description')
  );
  const [prevInitialTab, setPrevInitialTab] = useState(initialTab);
  if (initialTab !== prevInitialTab) {
    setPrevInitialTab(initialTab);
    if (initialTab === 'appraisal' && hasAppraisal) {
      setSelectedTab('appraisal');
    }
  }
  const activeTab =
    selectedTab === 'appraisal' && hasAppraisal ? 'appraisal' : 'description';

  const specs = product.specifications ?? [];
  const isCompact = mode === 'compact';
  const visibleSpecs = isCompact ? specs.slice(0, 4) : specs;
  const remainingSpecsCount = Math.max(0, specs.length - visibleSpecs.length);

  return (
    <section
      id="product-details-tabs"
      className="bg-surface border border-hairline rounded-lg overflow-hidden"
    >
      {/* Header / Tabs */}
      <div className="px-5 pt-3 border-b border-hairline bg-stone/40 flex flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={() => setSelectedTab('description')}
          className={`pb-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors inline-flex items-center gap-1.5 ${
            activeTab === 'description'
              ? 'border-ink text-ink'
              : 'border-transparent text-muted hover:text-ink'
          }`}
        >
          <FileText className="h-3.5 w-3.5 stroke-[1.5]" />
          <span>Mô tả chi tiết</span>
        </button>

        {hasAppraisal && (
          <button
            type="button"
            onClick={() => setSelectedTab('appraisal')}
            className={`pb-3 text-xs sm:text-sm font-semibold border-b-2 transition-colors inline-flex items-center gap-1.5 ${
              activeTab === 'appraisal'
                ? 'border-emerald text-emerald'
                : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            <FileCheck2 className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>Biên bản thẩm định</span>
          </button>
        )}
      </div>

      {/* Body */}
      <div className="p-5 space-y-5">
        {activeTab === 'description' && (
          <div className="space-y-4">
            {isCompact && !hideCompactTitle && product.title && (
              <h3 className="text-sm sm:text-base font-bold text-ink truncate">
                {product.title}
              </h3>
            )}

            <MarkdownContent
              content={product.description ?? ''}
              compact={isCompact}
            />

            {visibleSpecs.length > 0 && (
              <div className="space-y-2.5 pt-2 border-t border-hairline">
                <h4 className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Thông số chi tiết
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {visibleSpecs.map((spec, idx) => (
                    <div
                      key={`${spec.label}-${idx}`}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-lg bg-canvas border border-hairline text-xs"
                    >
                      <span className="text-muted shrink-0 max-w-[45%] truncate">
                        {spec.label}
                      </span>
                      <span className="font-semibold text-ink text-right truncate">
                        {spec.value}
                      </span>
                    </div>
                  ))}
                </div>
                {remainingSpecsCount > 0 && (
                  <p className="text-[11px] text-muted">
                    +{remainingSpecsCount} thông số khác...
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'appraisal' && product.appraisal && (
          <AppraisalDocumentViewer
            appraisal={product.appraisal}
            mode={mode}
            productId={isCompact ? product.id : undefined}
          />
        )}

        {isCompact && (
          <div className="pt-3 border-t border-hairline flex items-center justify-between gap-3">
            <span className="text-[11px] text-muted">
              {activeTab === 'appraisal'
                ? 'Xem toàn văn biên bản và toàn màn hình tại trang sản phẩm.'
                : 'Nội dung mô tả và thông số được rút gọn trong phòng đấu giá.'}
            </span>
            <Link
              to={
                activeTab === 'appraisal'
                  ? `/products/${product.id}#appraisal`
                  : `/products/${product.id}`
              }
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-vermilion hover:underline shrink-0"
            >
              <span>Xem chi tiết sản phẩm</span>
              <ExternalLink className="h-3.5 w-3.5 stroke-[1.5]" />
            </Link>
          </div>
        )}
      </div>
    </section>
  );
};
