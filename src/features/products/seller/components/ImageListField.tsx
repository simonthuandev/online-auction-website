import React from 'react';
import type { ProductImageInput } from '@/api/product.api';
import { AppImage } from '@/components/common';
import {
  setPrimaryImageAt,
  validateHttpImageUrl,
} from '../utils/productFormHelpers';
import {
  ArrowDown,
  ArrowUp,
  Image as ImageIcon,
  Info,
  Plus,
  Star,
  Trash2,
} from 'lucide-react';

interface ImagePreviewThumbProps {
  url: string;
  index: number;
}

const ImagePreviewThumb: React.FC<ImagePreviewThumbProps> = ({
  url,
  index,
}) => {
  const trimmed = url.trim();
  const isValid = validateHttpImageUrl(trimmed);

  return (
    <div className="h-14 w-14 shrink-0 rounded-lg border border-hairline bg-stone overflow-hidden flex items-center justify-center">
      <AppImage
        src={isValid ? trimmed : null}
        alt={`Xem trước ảnh ${index + 1}`}
        variant="product"
        className="h-full w-full object-cover"
      />
    </div>
  );
};

export interface ImageListFieldProps {
  images: ProductImageInput[];
  onChange: (nextImages: ProductImageInput[]) => void;
  disabled?: boolean;
  itemErrors?: Array<string | undefined>;
  rootError?: string;
}

export const ImageListField: React.FC<ImageListFieldProps> = ({
  images,
  onChange,
  disabled = false,
  itemErrors = [],
  rootError,
}) => {
  const handleAddRow = () => {
    if (disabled || images.length >= 20) return;
    const isFirst = images.length === 0;
    onChange([...images, { url: '', isPrimary: isFirst }]);
  };

  const handleUrlChange = (index: number, nextUrl: string) => {
    if (disabled) return;
    const next = images.map((img, i) =>
      i === index ? { ...img, url: nextUrl } : img
    );
    onChange(next);
  };

  const handleTogglePrimary = (index: number) => {
    if (disabled) return;
    const target = images[index];
    if (target?.isPrimary) {
      onChange(
        images.map((img, i) =>
          i === index ? { ...img, isPrimary: false } : img
        )
      );
    } else {
      onChange(setPrimaryImageAt(images, index));
    }
  };

  const handleMove = (index: number, direction: -1 | 1) => {
    if (disabled) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= images.length) return;
    const next = [...images];
    const [moved] = next.splice(index, 1);
    next.splice(targetIndex, 0, moved);
    onChange(next);
  };

  const handleRemove = (index: number) => {
    if (disabled) return;
    const next = images.filter((_, i) => i !== index);
    onChange(next);
  };

  const primaryCount = images.filter((img) => img.isPrimary).length;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <label className="block text-sm font-semibold text-ink">
            Hình ảnh sản phẩm{' '}
            <span className="num text-xs text-muted font-medium">
              ({images.length}/20)
            </span>
          </label>
          <p className="text-xs text-muted mt-0.5">
            Nhập URL ảnh công khai (http/https). Chọn tối đa 1 ảnh chính làm ảnh
            đại diện.
          </p>
        </div>

        <button
          type="button"
          onClick={handleAddRow}
          disabled={disabled || images.length >= 20}
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-surface border border-hairline hover:border-ink text-xs font-semibold text-ink disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          <Plus className="h-3.5 w-3.5 stroke-[1.5]" />
          <span>Thêm ảnh</span>
        </button>
      </div>

      {images.length === 1 && images[0]?.isPrimary && (
        <div className="flex items-center gap-2 text-xs text-ink bg-stone/70 border border-hairline rounded-lg px-3 py-2">
          <Info className="h-4 w-4 shrink-0 text-ink stroke-[1.5]" />
          <span>
            Sản phẩm chỉ có 1 ảnh nên ảnh này được tự động chọn làm{' '}
            <strong>Ảnh chính</strong>.
          </span>
        </div>
      )}

      {rootError && (
        <p className="text-xs font-medium text-vermilion" role="alert">
          {rootError}
        </p>
      )}

      {images.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-6 border border-dashed border-hairline rounded-lg bg-canvas text-center">
          <ImageIcon className="h-7 w-7 text-muted mb-2 stroke-[1.5]" />
          <p className="text-xs font-medium text-muted">
            Chưa có hình ảnh nào. Bạn có thể lưu bản nháp trước hoặc thêm ảnh
            ngay.
          </p>
          {!disabled && (
            <button
              type="button"
              onClick={handleAddRow}
              className="mt-3 inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-surface border border-hairline hover:border-ink text-xs font-semibold text-ink transition-colors"
            >
              <Plus className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>Thêm URL ảnh đầu tiên</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          {images.map((img, index) => {
            const errorMsg = itemErrors[index];
            return (
              <div
                key={index}
                className={`p-3 rounded-lg border transition-colors ${
                  img.isPrimary
                    ? 'border-ink bg-stone/40'
                    : 'border-hairline bg-surface'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <ImagePreviewThumb url={img.url} index={index} />

                    <div className="flex-1 min-w-0 space-y-1">
                      <label
                        htmlFor={`product-image-url-${index}`}
                        className="block text-[11px] font-semibold text-muted uppercase tracking-wider"
                      >
                        Ảnh <span className="num">#{index + 1}</span>
                      </label>
                      <input
                        id={`product-image-url-${index}`}
                        type="url"
                        value={img.url}
                        onChange={(e) => handleUrlChange(index, e.target.value)}
                        disabled={disabled}
                        placeholder="https://example.com/product-image.jpg"
                        aria-invalid={Boolean(errorMsg)}
                        className={`block w-full h-9 px-3 text-sm rounded-lg border bg-surface text-ink placeholder:text-muted outline-none transition-colors ${
                          errorMsg
                            ? 'border-vermilion focus:border-vermilion'
                            : 'border-hairline focus:border-ink'
                        } disabled:bg-stone disabled:text-muted`}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-1.5 pt-1 sm:pt-0">
                    <button
                      type="button"
                      onClick={() => handleTogglePrimary(index)}
                      disabled={disabled}
                      aria-pressed={img.isPrimary}
                      className={`inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-semibold border transition-colors ${
                        img.isPrimary
                          ? 'bg-ink text-white border-ink'
                          : 'bg-surface text-ink border-hairline hover:border-ink'
                      } disabled:opacity-50 disabled:cursor-not-allowed`}
                      title="Chọn làm ảnh chính"
                    >
                      <Star
                        className={`h-3.5 w-3.5 stroke-[1.5] ${
                          img.isPrimary ? 'fill-current' : ''
                        }`}
                      />
                      <span>{img.isPrimary ? 'Ảnh chính' : 'Đặt làm chính'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleMove(index, -1)}
                      disabled={disabled || index === 0}
                      aria-label={`Di chuyển ảnh ${index + 1} lên`}
                      className="w-8 h-8 flex items-center justify-center rounded-lg border border-hairline bg-surface text-ink hover:border-ink disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      <ArrowUp className="h-3.5 w-3.5 stroke-[1.5]" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleMove(index, 1)}
                      disabled={disabled || index === images.length - 1}
                      aria-label={`Di chuyển ảnh ${index + 1} xuống`}
                      className="w-8 h-8 flex items-center justify-center rounded-lg border border-hairline bg-surface text-ink hover:border-ink disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      <ArrowDown className="h-3.5 w-3.5 stroke-[1.5]" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleRemove(index)}
                      disabled={disabled}
                      aria-label={`Xóa ảnh ${index + 1}`}
                      className="w-8 h-8 flex items-center justify-center rounded-lg border border-hairline bg-surface text-vermilion hover:border-vermilion disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5 stroke-[1.5]" />
                    </button>
                  </div>
                </div>

                {errorMsg && (
                  <p
                    className="mt-1.5 text-xs text-vermilion font-medium"
                    role="alert"
                  >
                    {errorMsg}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {images.length > 0 && primaryCount === 0 && (
        <p className="text-xs text-amber font-medium">
          Chưa chọn ảnh chính. Bạn vẫn có thể lưu bản nháp, nhưng cần chọn 1
          ảnh chính để chuyển sang trạng thái Sẵn sàng.
        </p>
      )}
    </div>
  );
};
