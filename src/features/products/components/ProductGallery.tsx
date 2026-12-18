import React, { useCallback, useState } from 'react';
import { AppImage } from '@/components/common';
import { ChevronLeft, ChevronRight, Image as ImageIcon } from 'lucide-react';

export interface ProductGalleryProps {
  images?: Array<{ url: string; isPrimary: boolean }>;
  productTitle?: string;
}

export const ProductGallery: React.FC<ProductGalleryProps> = ({
  images = [],
  productTitle = 'Sản phẩm',
}) => {
  const sortedImages = React.useMemo(() => {
    if (!images || images.length === 0) return [];
    return [...images].sort(
      (a, b) => (b.isPrimary ? 1 : 0) - (a.isPrimary ? 1 : 0)
    );
  }, [images]);

  const [selectedIndex, setSelectedIndex] = useState(0);
  const [prevImages, setPrevImages] = useState(images);

  if (images !== prevImages) {
    setPrevImages(images);
    setSelectedIndex(0);
  }

  const handleNext = useCallback(() => {
    if (sortedImages.length <= 1) return;
    setSelectedIndex((prev) => (prev + 1) % sortedImages.length);
  }, [sortedImages.length]);

  const handlePrev = useCallback(() => {
    if (sortedImages.length <= 1) return;
    setSelectedIndex(
      (prev) => (prev - 1 + sortedImages.length) % sortedImages.length
    );
  }, [sortedImages.length]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      handleNext();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      handlePrev();
    }
  };

  if (sortedImages.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center aspect-[4/3] bg-surface-low rounded-2xl border border-hairline text-muted">
        <ImageIcon className="h-11 w-11 stroke-[1.5] mb-2" />
        <span className="text-sm">Sản phẩm chưa có hình ảnh</span>
      </div>
    );
  }

  const currentImage = sortedImages[selectedIndex];

  return (
    <div
      className="space-y-3 focus:outline-hidden"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      role="region"
      aria-label="Thư viện ảnh sản phẩm. Dùng phím mũi tên trái/phải để chuyển ảnh."
    >
      {/* Main Image Container */}
      <div className="relative aspect-[4/3] w-full bg-surface border border-hairline rounded-2xl shadow-xs overflow-hidden group">
        <AppImage
          src={currentImage?.url}
          alt={`${productTitle} - Ảnh ${selectedIndex + 1}`}
          variant="product"
          loading="eager"
          className="h-full w-full object-contain p-2 sm:p-4"
        />

        {currentImage?.isPrimary && (
          <div className="absolute top-3.5 left-3.5 px-3 py-1 bg-ink/90 text-white text-xs font-semibold rounded-full">
            Ảnh đại diện chính
          </div>
        )}

        <div className="num absolute bottom-3.5 right-3.5 px-3 py-1 bg-ink/80 text-white text-xs font-semibold rounded-full">
          {selectedIndex + 1} / {sortedImages.length}
        </div>

        {sortedImages.length > 1 && (
          <>
            <button
              type="button"
              onClick={handlePrev}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-surface/95 border border-outline hover:border-primary text-ink flex items-center justify-center shadow-xs transition-colors opacity-90 group-hover:opacity-100 focus:opacity-100"
              aria-label="Ảnh trước"
            >
              <ChevronLeft className="h-5 w-5 stroke-[1.75]" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-surface/95 border border-outline hover:border-primary text-ink flex items-center justify-center shadow-xs transition-colors opacity-90 group-hover:opacity-100 focus:opacity-100"
              aria-label="Ảnh kế tiếp"
            >
              <ChevronRight className="h-5 w-5 stroke-[1.75]" />
            </button>
          </>
        )}
      </div>

      {/* Thumbnails Strip */}
      {sortedImages.length > 1 && (
        <div
          className="flex gap-3 overflow-x-auto pb-1 no-scrollbar"
          role="tablist"
          aria-label="Danh sách hình thu nhỏ"
        >
          {sortedImages.map((img, index) => {
            const isSelected = index === selectedIndex;

            return (
              <button
                key={`${img.url}-${index}`}
                type="button"
                onClick={() => setSelectedIndex(index)}
                role="tab"
                aria-selected={isSelected}
                aria-label={`Xem ảnh ${index + 1}`}
                className={`relative shrink-0 h-16 w-20 sm:h-20 sm:w-24 rounded-xl overflow-hidden bg-surface-low transition-all cursor-pointer ${
                  isSelected
                    ? 'border-2 border-primary ring-2 ring-primary/20'
                    : 'border border-hairline hover:border-primary/60 opacity-75 hover:opacity-100'
                }`}
              >
                <AppImage
                  src={img.url}
                  alt={`Hình thu nhỏ ${index + 1}`}
                  variant="product"
                  className="h-full w-full object-cover"
                />
                {img.isPrimary && (
                  <span className="absolute bottom-0 inset-x-0 bg-ink/90 text-white text-[11px] font-semibold text-center py-0.5 leading-none">
                    Chính
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
