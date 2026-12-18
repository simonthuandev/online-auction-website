import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { ProductAppraisal } from '@/contracts/api.generated';
import { resolveAppraisalPreview } from '../utils/appraisalPreview';
import { AppImage } from '@/components/common';
import {
  ExternalLink,
  FileCheck2,
  FileText,
  Maximize2,
  RefreshCw,
  X,
} from 'lucide-react';

export interface AppraisalDocumentViewerProps {
  appraisal: ProductAppraisal;
  mode: 'compact' | 'full';
  productId?: string;
}

export const AppraisalDocumentViewer: React.FC<
  AppraisalDocumentViewerProps
> = ({ appraisal, mode, productId }) => {
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [useGoogleViewer, setUseGoogleViewer] = useState(false);
  const [prevUrl, setPrevUrl] = useState(appraisal.documentUrl);

  if (appraisal.documentUrl !== prevUrl) {
    setPrevUrl(appraisal.documentUrl);
    setUseGoogleViewer(false);
  }

  useEffect(() => {
    if (!fullscreenOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setFullscreenOpen(false);
      }
    };

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [fullscreenOpen]);

  const preview = resolveAppraisalPreview(appraisal.documentUrl);
  if (!preview) {
    return (
      <div className="p-4 rounded-lg border border-hairline bg-canvas text-xs text-muted">
        Liên kết biên bản thẩm định không hợp lệ.
      </div>
    );
  }

  const title = appraisal.title?.trim() || 'Biên bản thẩm định sản phẩm';
  const issuer = appraisal.issuer?.trim();
  const issuedAt = appraisal.issuedAt?.trim();
  const isCompact = mode === 'compact';

  const activeIframeSrc =
    preview.kind === 'pdf' && useGoogleViewer && preview.googleViewerUrl
      ? preview.googleViewerUrl
      : preview.embedUrl;

  const renderViewport = (heightClass: string, interactive: boolean) => {
    if (preview.kind === 'image' && preview.embedUrl) {
      return (
        <div
          className={`${heightClass} w-full bg-stone/70 flex items-center justify-center overflow-hidden relative`}
        >
          <AppImage
            src={preview.embedUrl}
            alt={title}
            variant="product"
            className="w-full h-full object-contain"
          />
          {!interactive && (
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-surface via-surface/75 to-transparent"
              aria-hidden="true"
            />
          )}
        </div>
      );
    }

    if (
      (preview.kind === 'google-drive' || preview.kind === 'pdf') &&
      activeIframeSrc
    ) {
      return (
        <div
          className={`${heightClass} w-full bg-stone/50 relative overflow-hidden`}
        >
          <iframe
            src={activeIframeSrc}
            title={title}
            referrerPolicy="no-referrer"
            loading="lazy"
            allow="autoplay"
            className={`w-full h-full border-0 bg-white ${
              !interactive ? 'pointer-events-none' : ''
            }`}
          />
          {!interactive && (
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-surface via-surface/80 to-transparent"
              aria-hidden="true"
            />
          )}
        </div>
      );
    }

    return (
      <div className="p-6 bg-canvas flex flex-col items-center justify-center text-center gap-3 min-h-[180px]">
        <div className="w-11 h-11 rounded-lg bg-surface border border-hairline text-ink flex items-center justify-center">
          <FileText className="h-5 w-5 stroke-[1.5]" />
        </div>
        <div className="space-y-1 max-w-md">
          <p className="text-sm font-semibold text-ink">{title}</p>
          <p className="text-xs text-muted break-all">
            Nguồn tài liệu: <span className="font-medium">{preview.hostLabel}</span>
          </p>
        </div>
        <a
          href={preview.originalUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="h-9 px-4 rounded-lg bg-ink hover:bg-ink/90 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
        >
          <span>Mở tài liệu thẩm định</span>
          <ExternalLink className="h-3.5 w-3.5 stroke-[1.5]" />
        </a>
      </div>
    );
  };

  return (
    <div className="space-y-3">
      {/* Header metadata bar */}
      <div className="p-4 rounded-xl bg-emerald-soft/70 border border-emerald-border flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="p-2.5 rounded-xl bg-surface border border-emerald-border text-emerald-strong shrink-0">
            <FileCheck2 className="h-5 w-5 stroke-[1.75]" />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm sm:text-base font-bold text-ink truncate max-w-md">
                {title}
              </p>
              <span className="px-2 py-0.5 rounded-full bg-surface border border-emerald-border text-xs font-semibold text-emerald-strong">
                {preview.hostLabel}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-muted">
              {issuer && <span>Đơn vị: {issuer}</span>}
              {issuedAt && <span>Ngày cấp: {issuedAt}</span>}
              <span>Tài liệu do người bán cung cấp</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!isCompact && preview.kind === 'pdf' && preview.googleViewerUrl && (
            <button
              type="button"
              onClick={() => setUseGoogleViewer((prev) => !prev)}
              className="h-9 px-3 rounded-lg border border-outline bg-surface hover:border-primary text-xs font-semibold text-ink inline-flex items-center gap-1.5 transition-colors"
              title="Chuyển trình xem PDF nếu host gốc chặn nhúng"
            >
              <RefreshCw className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>
                {useGoogleViewer ? 'Trình xem gốc' : 'Google Viewer'}
              </span>
            </button>
          )}

          {!isCompact && preview.embedUrl && (
            <button
              type="button"
              onClick={() => setFullscreenOpen(true)}
              className="h-9 px-3 rounded-lg border border-outline bg-surface hover:border-primary text-xs font-semibold text-ink inline-flex items-center gap-1.5 transition-colors"
            >
              <Maximize2 className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>Toàn màn hình</span>
            </button>
          )}

          <a
            href={preview.originalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="h-9 px-3 rounded-lg border border-primary/20 bg-surface hover:bg-primary-container text-xs font-semibold text-primary inline-flex items-center gap-1.5 transition-colors"
          >
            <span>Mở bản gốc</span>
            <ExternalLink className="h-3.5 w-3.5 stroke-[1.5]" />
          </a>
        </div>
      </div>

      {/* Document Viewport */}
      <div className="rounded-xl border border-hairline overflow-hidden bg-surface relative">
        {isCompact ? (
          productId ? (
            <Link
              to={`/products/${productId}#appraisal`}
              className="block group relative"
              title="Bấm để xem toàn bộ biên bản thẩm định"
            >
              {renderViewport('h-[240px]', false)}
              <div className="absolute bottom-3 right-3 px-3 py-1.5 rounded-lg bg-ink/90 text-white text-xs font-semibold opacity-95 group-hover:bg-primary transition-colors">
                Xem đầy đủ tài liệu →
              </div>
            </Link>
          ) : (
            renderViewport('h-[240px]', true)
          )
        ) : (
          renderViewport('h-[520px] sm:h-[600px]', true)
        )}
      </div>

      {!isCompact && (
        <p className="text-xs text-muted leading-relaxed">
          Lưu ý: Tài liệu thẩm định do người bán đính kèm. Nếu khung xem trước
          không tải được do cài đặt quyền riêng tư hoặc host gốc chặn nhúng, vui
          lòng bấm <strong>Mở bản gốc</strong> để xem trực tiếp.
        </p>
      )}

      {/* Fullscreen Reader Modal */}
      {fullscreenOpen && preview.embedUrl && (
        <div
          className="fixed inset-0 z-[80] bg-ink/60 flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={`Trình đọc toàn màn hình: ${title}`}
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setFullscreenOpen(false);
            }
          }}
        >
          <div className="w-[95vw] h-[90vh] bg-surface rounded-lg border border-ink overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-hairline bg-stone/60 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <p className="text-sm font-bold text-ink truncate">{title}</p>
                {(issuer || issuedAt) && (
                  <p className="text-[11px] text-muted truncate">
                    {[issuer, issuedAt].filter(Boolean).join(' · ')}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={preview.originalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-8 px-3 rounded-md border border-hairline bg-surface hover:border-ink text-xs font-semibold text-ink inline-flex items-center gap-1 transition-colors"
                >
                  <span>Mở tab mới</span>
                  <ExternalLink className="h-3.5 w-3.5 stroke-[1.5]" />
                </a>
                <button
                  type="button"
                  onClick={() => setFullscreenOpen(false)}
                  aria-label="Đóng toàn màn hình"
                  className="p-1.5 rounded-md border border-hairline bg-surface text-ink hover:border-ink transition-colors"
                >
                  <X className="h-4 w-4 stroke-[1.5]" />
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 bg-stone/40">
              {renderViewport('h-full', true)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
