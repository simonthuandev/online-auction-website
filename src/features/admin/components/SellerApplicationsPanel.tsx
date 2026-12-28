import React, { useState } from 'react';
import { toast } from 'sonner';
import type {
  SellerApplication,
  SellerApplicationStatus,
} from '@/api/admin.api';
import { formatLocalTime } from '@/lib/time';
import {
  AppImage,
  EmptyState,
  ErrorState,
  Skeleton,
  StatusBadge,
} from '@/components/common';
import {
  useAdminSellerApplications,
  useReviewSellerApplication,
} from '../hooks/useAdmin';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  RefreshCw,
  X,
  XCircle,
  ZoomIn,
} from 'lucide-react';

export const SellerApplicationsPanel: React.FC = () => {
  const [statusFilter, setStatusFilter] = useState<
    SellerApplicationStatus | 'ALL'
  >('PENDING');
  const [page, setPage] = useState(1);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<SellerApplication | null>(
    null
  );
  const [rejectionReason, setRejectionReason] = useState('');

  const {
    data: appPage,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useAdminSellerApplications({
    page,
    pageSize: 15,
    status: statusFilter === 'ALL' ? undefined : statusFilter,
  });

  const reviewMutation = useReviewSellerApplication();

  const apps = appPage?.items ?? [];
  const total = appPage?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / 15));

  const handleApprove = async (app: SellerApplication) => {
    if (reviewMutation.isPending) return;
    try {
      await reviewMutation.mutateAsync({
        applicationId: app.id,
        input: { status: 'APPROVED' },
      });
      toast.success(
        `Đã duyệt hồ sơ "${app.shopName}" và nâng quyền lên Người bán (SELLER).`
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Không thể duyệt hồ sơ lúc này.'
      );
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget || reviewMutation.isPending) return;
    const reason = rejectionReason.trim();
    if (reason.length < 3) {
      toast.error('Vui lòng nhập lý do từ chối (ít nhất 3 ký tự).');
      return;
    }

    try {
      await reviewMutation.mutateAsync({
        applicationId: rejectTarget.id,
        input: { status: 'REJECTED', rejectionReason: reason },
      });
      toast.success(`Đã từ chối hồ sơ "${rejectTarget.shopName}".`);
      setRejectTarget(null);
      setRejectionReason('');
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : 'Không thể từ chối hồ sơ lúc này.'
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-ink">
            Duyệt hồ sơ Người bán (KYC)
          </h1>
          <p className="text-xs sm:text-sm text-muted mt-0.5">
            Kiểm tra thông tin cửa hàng và ảnh Giấy phép kinh doanh để cấp quyền Người bán.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-outline bg-surface text-xs sm:text-sm font-semibold text-ink hover:border-primary disabled:opacity-60"
        >
          <RefreshCw
            className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`}
          />
          Làm mới
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { label: 'Chờ duyệt', value: 'PENDING' },
            { label: 'Đã duyệt', value: 'APPROVED' },
            { label: 'Bị từ chối', value: 'REJECTED' },
            { label: 'Tất cả', value: 'ALL' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.value}
            type="button"
            onClick={() => {
              setStatusFilter(tab.value);
              setPage(1);
            }}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
              statusFilter === tab.value
                ? 'bg-primary text-white border-primary'
                : 'bg-surface text-muted border-hairline hover:text-ink'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      {isLoading && (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <Skeleton key={n} className="h-32 w-full rounded-2xl" />
          ))}
        </div>
      )}

      {!isLoading && isError && (
        <ErrorState
          title="Không thể tải danh sách hồ sơ người bán"
          error={error}
          onRetry={() => void refetch()}
        />
      )}

      {!isLoading && !isError && apps.length === 0 && (
        <EmptyState
          title="Không có hồ sơ nào"
          description="Chưa có đơn đăng ký người bán nào khớp với bộ lọc hiện tại."
        />
      )}

      {!isLoading && !isError && apps.length > 0 && (
        <div className="space-y-4">
          {apps.map((app) => (
            <div
              key={app.id}
              className="bg-surface border border-hairline rounded-2xl p-5 flex flex-col md:flex-row gap-5 justify-between"
            >
              <div className="flex flex-col sm:flex-row gap-4 min-w-0 flex-1">
                {/* Business License Thumbnail */}
                <button
                  type="button"
                  onClick={() => setPreviewUrl(app.businessLicenseUrl)}
                  className="group relative w-full sm:w-40 aspect-[4/3] rounded-xl overflow-hidden border border-hairline bg-surface-low shrink-0"
                  title="Phóng to ảnh GPKD"
                >
                  <AppImage
                    src={app.businessLicenseUrl}
                    alt={`GPKD ${app.shopName}`}
                    containerClassName="w-full h-full"
                  />
                  <span className="absolute inset-0 bg-ink/30 opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-white text-xs font-semibold gap-1">
                    <ZoomIn className="h-4 w-4" />
                    Phóng to
                  </span>
                </button>

                {/* Info */}
                <div className="min-w-0 space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge
                      domain="sellerApplication"
                      status={app.status}
                      size="sm"
                    />
                    <span className="num text-xs text-muted">
                      Gửi lúc: {formatLocalTime(app.createdAt)}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-ink">
                    {app.shopName}
                  </h3>
                  <p className="text-xs sm:text-sm text-muted leading-relaxed">
                    {app.businessDescription}
                  </p>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                    <span>
                      SĐT: <strong className="num text-ink">{app.phone}</strong>
                    </span>
                    <span>
                      Địa chỉ: <strong className="text-ink">{app.address}</strong>
                    </span>
                  </div>

                  {app.rejectionReason && (
                    <p className="text-xs text-danger-strong bg-danger-soft px-3 py-1.5 rounded-lg inline-block">
                      Lý do từ chối: {app.rejectionReason}
                    </p>
                  )}
                </div>
              </div>

              {/* Actions */}
              {app.status === 'PENDING' && (
                <div className="flex md:flex-col items-center md:items-end justify-end gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={reviewMutation.isPending}
                    onClick={() => void handleApprove(app)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-strong text-white text-xs font-bold hover:opacity-90 disabled:opacity-60 transition"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Duyệt (Nâng Seller)
                  </button>
                  <button
                    type="button"
                    disabled={reviewMutation.isPending}
                    onClick={() => {
                      setRejectTarget(app);
                      setRejectionReason('');
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-danger-border bg-surface text-danger-strong text-xs font-bold hover:bg-danger-soft disabled:opacity-60 transition"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Từ chối
                  </button>
                </div>
              )}
            </div>
          ))}

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-3 border-t border-hairline text-xs text-muted">
              <span>
                Trang <strong className="text-ink">{page}</strong> /{' '}
                <strong className="text-ink">{totalPages}</strong> (Tổng {total}{' '}
                hồ sơ)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-hairline bg-surface hover:bg-surface-low disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" /> Trước
                </button>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-hairline bg-surface hover:bg-surface-low disabled:opacity-40"
                >
                  Sau <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Image Preview Lightbox */}
      {previewUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/75"
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewUrl(null)}
        >
          <div
            className="relative max-w-3xl w-full bg-surface rounded-2xl p-3 space-y-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-2">
              <a
                href={previewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                Mở ảnh gốc <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <button
                type="button"
                onClick={() => setPreviewUrl(null)}
                className="p-1.5 rounded-lg text-muted hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={previewUrl}
              alt="Ảnh Giấy phép kinh doanh phóng to"
              className="w-full max-h-[75vh] object-contain rounded-xl bg-slate-100"
            />
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleConfirmReject}
            className="w-full max-w-md bg-surface border border-hairline rounded-2xl shadow-xl p-5 space-y-4"
          >
            <h3 className="text-base font-bold text-ink">
              Từ chối hồ sơ &ldquo;{rejectTarget.shopName}&rdquo;
            </h3>
            <div className="space-y-1.5">
              <label
                htmlFor="admin-reject-reason"
                className="block text-xs font-semibold text-ink"
              >
                Lý do từ chối <span className="text-danger-strong">*</span>
              </label>
              <textarea
                id="admin-reject-reason"
                rows={3}
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="Ví dụ: Ảnh GPKD bị mờ, không đọc được mã số doanh nghiệp..."
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-outline bg-surface text-ink focus:border-primary outline-none"
              />
            </div>
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                disabled={reviewMutation.isPending}
                className="px-4 py-2 rounded-xl border border-outline text-xs font-semibold text-ink hover:bg-surface-low"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={reviewMutation.isPending}
                className="px-4 py-2 rounded-xl bg-danger-strong text-white text-xs font-bold hover:opacity-90 disabled:opacity-60"
              >
                {reviewMutation.isPending ? 'Đang gửi...' : 'Xác nhận từ chối'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

