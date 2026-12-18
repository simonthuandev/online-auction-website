import React, { useRef, useState } from 'react';
import { toast } from 'sonner';
import { ApiError } from '@/api/client';
import type { ProductImageInput } from '@/api/product.api';
import {
  mapUploadErrorMessage,
  uploadImageToCloudinary,
  validateImageFile,
} from '@/api/upload.api';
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
  Upload,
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
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{
    current: number;
    total: number;
  } | null>(null);

  const isLocked = disabled || isUploading;

  const handleAddRow = () => {
    if (isLocked || images.length >= 20) return;
    const isFirst = images.length === 0;
    onChange([...images, { url: '', isPrimary: isFirst }]);
  };

  const handleFilesSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const selectedFiles = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (isLocked || selectedFiles.length === 0) return;

    const remainingSlots = Math.max(0, 20 - images.length);
    if (remainingSlots === 0) {
      toast.error('Đã đạt giới hạn tối đa 20 ảnh cho mỗi sản phẩm.');
      return;
    }

    const filesToUpload = selectedFiles.slice(0, remainingSlots);
    if (selectedFiles.length > remainingSlots) {
      toast.warning(
        `Chỉ có thể tải thêm tối đa ${remainingSlots} ảnh (giới hạn 20 ảnh/sản phẩm).`
      );
    }

    setIsUploading(true);
    const uploadedUrls: string[] = [];

    try {
      for (let i = 0; i < filesToUpload.length; i += 1) {
        const file = filesToUpload[i];
        const validation = validateImageFile(file);
        if (!validation.valid) {
          toast.error(`${file.name}: ${validation.error ?? 'Tệp ảnh không hợp lệ.'}`);
          continue;
        }

        setUploadProgress({ current: i + 1, total: filesToUpload.length });

        try {
          const secureUrl = await uploadImageToCloudinary('product', file);
          uploadedUrls.push(secureUrl);
        } catch (err: unknown) {
          toast.error(mapUploadErrorMessage(err));
          if (
            err instanceof ApiError &&
            (err.statusCode === 501 ||
              err.statusCode === 403 ||
              err.statusCode === 401)
          ) {
            break;
          }
        }
      }

      if (uploadedUrls.length > 0) {
        const shouldSetFirstPrimary = images.length === 0;
        const appended: ProductImageInput[] = uploadedUrls.map((url, idx) => ({
          url,
          isPrimary: shouldSetFirstPrimary && idx === 0,
        }));
        onChange([...images, ...appended]);
        toast.success(`Đã tải lên ${uploadedUrls.length} ảnh sản phẩm.`);
      }
    } finally {
      setIsUploading(false);
      setUploadProgress(null);
    }
  };

  const handleUrlChange = (index: number, nextUrl: string) => {
    if (isLocked) return;
    const next = images.map((img, i) =>
      i === index ? { ...img, url: nextUrl } : img
    );
    onChange(next);
  };

  const handleTogglePrimary = (index: number) => {
    if (isLocked) return;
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
    if (isLocked) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= images.length) return;
    const next = [...images];
    const [moved] = next.splice(index, 1);
    next.splice(targetIndex, 0, moved);
    onChange(next);
  };

  const handleRemove = (index: number) => {
    if (isLocked) return;
    const next = images.filter((_, i) => i !== index);
    onChange(next);
  };

  const primaryCount = images.filter((img) => img.isPrimary).length;

  return (
    <div className="space-y-3">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="hidden"
        onChange={(e) => void handleFilesSelected(e)}
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <label className="block text-sm font-semibold text-ink">
            Hình ảnh sản phẩm{' '}
            <span className="num text-xs text-muted font-medium">
              ({images.length}/20)
            </span>
          </label>
          <p className="text-xs text-muted mt-0.5">
            Tải ảnh trực tiếp (JPG, PNG, WEBP ≤ 5MB) hoặc dán URL ảnh công khai.
            Chọn tối đa 1 ảnh chính làm ảnh đại diện.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isLocked || images.length >= 20}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-ink hover:bg-ink/90 text-white text-xs font-semibold disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {isUploading ? (
              <>
                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                <span>
                  {uploadProgress
                    ? `Đang tải (${uploadProgress.current}/${uploadProgress.total})...`
                    : 'Đang tải...'}
                </span>
              </>
            ) : (
              <>
                <Upload className="h-3.5 w-3.5 stroke-[1.5]" />
                <span>Tải ảnh lên</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleAddRow}
            disabled={isLocked || images.length >= 20}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-surface border border-hairline hover:border-ink text-xs font-semibold text-ink disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <Plus className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>Thêm URL ảnh</span>
          </button>
        </div>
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
        <p className="text-xs sm:text-sm font-medium text-danger-strong" role="alert">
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
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-ink hover:bg-ink/90 text-white text-xs font-semibold disabled:opacity-50 transition-colors"
              >
                <Upload className="h-3.5 w-3.5 stroke-[1.5]" />
                <span>Tải ảnh lên</span>
              </button>
              <button
                type="button"
                onClick={handleAddRow}
                disabled={isUploading}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-surface border border-hairline hover:border-ink text-xs font-semibold text-ink disabled:opacity-50 transition-colors"
              >
                <Plus className="h-3.5 w-3.5 stroke-[1.5]" />
                <span>Thêm URL ảnh đầu tiên</span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          {images.map((img, index) => {
            const errorMsg = itemErrors[index];
            return (
              <div
                key={index}
                className={`p-3.5 rounded-xl border transition-colors ${
                  img.isPrimary
                    ? 'border-primary bg-surface-low'
                    : 'border-hairline bg-surface'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <ImagePreviewThumb url={img.url} index={index} />

                    <div className="flex-1 min-w-0 space-y-1">
                      <label
                        htmlFor={`product-image-url-${index}`}
                        className="block text-xs font-semibold text-muted uppercase tracking-wider"
                      >
                        Ảnh <span className="num">#{index + 1}</span>
                      </label>
                      <input
                        id={`product-image-url-${index}`}
                        type="url"
                        value={img.url}
                        onChange={(e) => handleUrlChange(index, e.target.value)}
                        disabled={isLocked}
                        placeholder="https://example.com/product-image.jpg"
                        aria-invalid={Boolean(errorMsg)}
                        className={`block w-full h-10 px-3 text-sm rounded-lg border bg-surface text-ink placeholder:text-subtle outline-none transition-colors ${
                          errorMsg
                            ? 'border-danger focus:border-danger'
                            : 'border-hairline focus:border-primary'
                        } disabled:bg-surface-container disabled:text-muted`}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-1.5 pt-1 sm:pt-0">
                    <button
                      type="button"
                      onClick={() => handleTogglePrimary(index)}
                      disabled={isLocked}
                      aria-pressed={img.isPrimary}
                      className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-lg text-xs font-semibold border transition-colors ${
                        img.isPrimary
                          ? 'bg-primary text-white border-primary'
                          : 'bg-surface text-ink border-outline hover:border-primary'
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
                      disabled={isLocked || index === 0}
                      aria-label={`Di chuyển ảnh ${index + 1} lên`}
                      className="w-9 h-9 flex items-center justify-center rounded-lg border border-outline bg-surface text-ink hover:border-primary disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      <ArrowUp className="h-3.5 w-3.5 stroke-[1.5]" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleMove(index, 1)}
                      disabled={isLocked || index === images.length - 1}
                      aria-label={`Di chuyển ảnh ${index + 1} xuống`}
                      className="w-9 h-9 flex items-center justify-center rounded-lg border border-outline bg-surface text-ink hover:border-primary disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      <ArrowDown className="h-3.5 w-3.5 stroke-[1.5]" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleRemove(index)}
                      disabled={isLocked}
                      aria-label={`Xóa ảnh ${index + 1}`}
                      className="w-9 h-9 flex items-center justify-center rounded-lg border border-danger-border bg-surface text-danger-strong hover:bg-danger-soft disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5 stroke-[1.5]" />
                    </button>
                  </div>
                </div>

                {errorMsg && (
                  <p
                    className="mt-1.5 text-xs text-danger-strong font-medium"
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
