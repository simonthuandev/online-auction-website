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
      className="bg-surface border border-hairline rounded-2xl shadow-xs overflow-hidden"
    >
      {/* Header / Tabs */}
      <div className="px-5 pt-3.5 border-b border-hairline bg-surface-low/60 flex flex-wrap items-center gap-5">
        <button
          type="button"
          onClick={() => setSelectedTab('description')}
          className={`pb-3.5 text-sm sm:text-base font-bold border-b-2 transition-colors inline-flex items-center gap-2 ${
            activeTab === 'description'
              ? 'border-primary text-primary'
              : 'border-transparent text-muted hover:text-ink'
          }`}
        >
          <FileText className="h-4 w-4 stroke-[1.75]" />
          <span>Mô tả chi tiết</span>
        </button>

        {hasAppraisal && (
          <button
            type="button"
            onClick={() => setSelectedTab('appraisal')}
            className={`pb-3.5 text-sm sm:text-base font-bold border-b-2 transition-colors inline-flex items-center gap-2 ${
              activeTab === 'appraisal'
                ? 'border-emerald-strong text-emerald-strong'
                : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            <FileCheck2 className="h-4 w-4 stroke-[1.75]" />
            <span>Biên bản thẩm định</span>
          </button>
        )}
      </div>

      {/* Body */}
      <div className="p-5 sm:p-6 space-y-5">
        {activeTab === 'description' && (
          <div className="space-y-4">
            {isCompact && !hideCompactTitle && product.title && (
              <h3 className="text-base font-bold text-ink truncate">
                {product.title}
              </h3>
            )}

            <MarkdownContent
              content={product.description ?? ''}
              compact={isCompact}
            />

            {visibleSpecs.length > 0 && (
              <div className="space-y-3 pt-3 border-t border-hairline">
                <h4 className="text-xs font-bold uppercase tracking-wider text-muted">
                  Thông số chi tiết
                </h4>
                <div
                  className={
                    isCompact
                      ? 'grid grid-cols-1 sm:grid-cols-2 gap-2.5'
                      : 'grid grid-cols-1 gap-2'
                  }
                >
                  {visibleSpecs.map((spec, idx) => (
                    <div
                      key={`${spec.label}-${idx}`}
                      className={`flex gap-3 px-4 py-3 rounded-xl bg-surface-low border border-hairline text-xs sm:text-sm ${
                        isCompact
                          ? 'items-center justify-between'
                          : 'items-start justify-between gap-4'
                      }`}
                    >
                      <span
                        className={`text-muted shrink-0 ${
                          isCompact ? 'max-w-[46%] truncate' : 'max-w-[42%] break-words'
                        }`}
                      >
                        {spec.label}
                      </span>
                      <span
                        className={`font-bold text-ink text-right ${
                          isCompact ? 'truncate' : 'min-w-0 flex-1 break-words'
                        }`}
                      >
                        {spec.value}
                      </span>
                    </div>
                  ))}
                </div>
                {remainingSpecsCount > 0 && (
                  <p className="text-xs text-muted font-medium">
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
          <div className="pt-3.5 border-t border-hairline flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-muted">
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
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline shrink-0"
            >
              <span>Xem chi tiết sản phẩm</span>
              <ExternalLink className="h-4 w-4 stroke-[1.75]" />
            </Link>
          </div>
        )}
      </div>
    </section>
  );
};
