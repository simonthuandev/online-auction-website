import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { ApiError } from '@/api/client';
import { usePublicUser } from '@/features/auth/hooks/usePublicUser';
import {
  useAdminFraudCaseDetail,
  useReviewAdminFraudCase,
} from '@/features/ai/hooks/useAdminFraud';
import {
  FRAUD_FEATURE_LABELS,
  FRAUD_STATUS_META,
  formatFraudFeatureValue,
  getFraudReasonLabel,
} from '@/features/ai/utils/fraudLabels';
import { formatLocalTime } from '@/lib/time';
import { ErrorState, Skeleton } from '@/components/common';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  ExternalLink,
  ShieldAlert,
  UserCog,
  X,
  XCircle,
} from 'lucide-react';

export interface FraudCaseDetailModalProps {
  caseId: string | null;
  onClose: () => void;
}

const MAX_NOTE_LENGTH = 500;

export const FraudCaseDetailModal: React.FC<FraudCaseDetailModalProps> = ({
  caseId,
  onClose,
}) => {
  const {
    data: detail,
    isLoading,
    isError,
    error,
    refetch,
  } = useAdminFraudCaseDetail(caseId, Boolean(caseId));
  const { data: bidderUser } = usePublicUser(detail?.bidderId);
  const reviewMutation = useReviewAdminFraudCase();

  const [note, setNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [prevCaseId, setPrevCaseId] = useState(caseId);

  if (caseId !== prevCaseId) {
    setPrevCaseId(caseId);
    setNote('');
    setFormError(null);
  }

  useEffect(() => {
    if (!caseId) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !reviewMutation.isPending) {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [caseId, onClose, reviewMutation.isPending]);

  if (!caseId) return null;

  const trimmedNote = note.trim();
  const isSubmitting = reviewMutation.isPending;

  const handleCopy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`Đã sao chép ${label}`);
    } catch {
      toast.error('Không thể sao chép tự động');
    }
  };

  const handleReview = async (status: 'CONFIRMED' | 'DISMISSED') => {
    if (isSubmitting) return;
    if (trimmedNote.length === 0) {
      setFormError('Vui lòng nhập ghi chú thẩm định (1–500 ký tự).');
      return;
    }
    if (trimmedNote.length > MAX_NOTE_LENGTH) {
      setFormError(`Ghi chú thẩm định tối đa ${MAX_NOTE_LENGTH} ký tự.`);
      return;
    }

    setFormError(null);
    try {
      await reviewMutation.mutateAsync({
        caseId,
        body: { status, note: trimmedNote },
      });
      setNote('');
      toast.success(
        status === 'CONFIRMED'
          ? 'Đã xác nhận hồ sơ gian lận.'
          : 'Đã bỏ qua cảnh báo gian lận.'
      );
    } catch (err) {
      if (err instanceof ApiError && err.statusCode === 409) {
        const msg =
          'Hồ sơ này đã được quản trị viên khác xử lý. Đang tải lại trạng thái mới nhất...';
        setFormError(msg);
        toast.warning(msg);
        void refetch();
        return;
      }
      const msg =
        err instanceof ApiError && err.message
          ? err.message
          : 'Không thể lưu kết quả thẩm định. Vui lòng thử lại.';
      setFormError(msg);
      toast.error(msg);
    }
  };

  const scorePct = detail
    ? Math.max(0, Math.min(100, detail.score * 100))
    : 0;
  const threshold = detail?.threshold ?? null;
  const thresholdPct =
    threshold !== null && Number.isFinite(threshold)
      ? Math.max(0, Math.min(100, threshold * 100))
      : null;
  const isAboveThreshold =
    detail !== undefined && threshold !== null
      ? detail.score >= threshold
      : scorePct >= 55;

  const statusMeta = detail ? FRAUD_STATUS_META[detail.status] : null;
  const featureEntries = Object.entries(detail?.features ?? {});
  const bidderSearchQuery = bidderUser?.name || detail?.bidderId || '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) {
          onClose();
        }
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="fraud-case-modal-title"
    >
      <div className="w-full max-w-3xl max-h-[90vh] bg-surface border border-hairline rounded-2xl shadow-xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-hairline flex items-center justify-between gap-4 shrink-0">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-danger-soft text-danger-strong flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5 stroke-[1.75]" />
            </div>
            <div className="min-w-0">
              <h2
                id="fraud-case-modal-title"
                className="text-lg font-extrabold text-ink truncate"
              >
                Chi tiết cảnh báo gian lận{' '}
                <span className="num text-muted font-bold">
                  #{caseId.slice(0, 8)}
                </span>
              </h2>
              {detail && (
                <p className="text-xs text-muted">
                  Phát hiện lúc {formatLocalTime(detail.flaggedAt ?? detail.createdAt)}
                </p>
              )}
            </div>
            {statusMeta && (
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${statusMeta.badgeClass}`}
              >
                {statusMeta.label}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Đóng"
            className="p-2 rounded-lg text-muted hover:text-ink hover:bg-surface-low transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5 stroke-[1.75]" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {isLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-28 w-full rounded-xl" />
              <Skeleton className="h-24 w-full rounded-xl" />
              <Skeleton className="h-44 w-full rounded-xl" />
            </div>
          ) : isError || !detail ? (
            <ErrorState
              title="Không thể tải chi tiết cảnh báo"
              error={error}
              onRetry={() => void refetch()}
            />
          ) : (
            <>
              {/* Risk Overview */}
              <div className="p-5 rounded-2xl bg-surface-low border border-hairline space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-muted">
                      Điểm rủi ro gian lận
                    </p>
                    <div className="flex items-baseline gap-2.5 mt-1">
                      <span
                        className={`num text-3xl font-extrabold ${
                          isAboveThreshold
                            ? 'text-danger-strong'
                            : 'text-amber-strong'
                        }`}
                      >
                        {scorePct.toFixed(1)}%
                      </span>
                      <span className="num text-xs text-muted">
                        ({detail.score.toFixed(4)}
                        {threshold !== null
                          ? ` / ngưỡng ${threshold.toFixed(4)}`
                          : ''}
                        )
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="px-2.5 py-1 rounded-full bg-surface border border-hairline font-semibold text-ink">
                      Chế độ:{' '}
                      {detail.mode === 'model'
                        ? 'Mô hình ML'
                        : detail.mode === 'rules'
                        ? 'Luật tĩnh'
                        : 'Không xác định'}
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-surface border border-hairline font-semibold text-ink">
                      Giai đoạn:{' '}
                      {detail.stage === 'post_auction'
                        ? 'Hậu kiểm sau phiên'
                        : 'Thời gian thực'}
                    </span>
                    <span className="num px-2.5 py-1 rounded-full bg-primary-container/70 text-on-primary-container font-bold">
                      {detail.modelVersion}
                    </span>
                  </div>
                </div>

                {/* Progress Bar with optional threshold marker */}
                <div className="space-y-1.5">
                  <div className="relative h-3 w-full rounded-full bg-surface border border-hairline overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isAboveThreshold
                          ? 'bg-danger-strong'
                          : 'bg-amber-strong'
                      }`}
                      style={{ width: `${scorePct}%` }}
                    />
                    {thresholdPct !== null && (
                      <div
                        className="absolute top-0 bottom-0 w-0.5 bg-ink"
                        style={{ left: `${thresholdPct}%` }}
                        title={`Ngưỡng cảnh báo: ${thresholdPct.toFixed(1)}%`}
                      />
                    )}
                  </div>
                  {thresholdPct !== null && (
                    <p className="text-[11px] text-muted">
                      Vạch đen đánh dấu ngưỡng cảnh báo ({thresholdPct.toFixed(1)}%).
                    </p>
                  )}
                </div>
              </div>

              {/* Related Entities & Human-in-the-loop Notice */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-surface border border-hairline space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted">
                    Phiên đấu giá liên quan
                  </p>
                  <p className="num text-sm font-semibold text-ink break-all">
                    {detail.auctionId}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Link
                      to={`/auctions/${detail.auctionId}`}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
                    >
                      <ExternalLink className="w-3.5 h-3.5 stroke-[2]" />
                      <span>Mở phòng đấu giá</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopy(detail.auctionId, 'mã phiên')
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-ink"
                    >
                      <Copy className="w-3.5 h-3.5 stroke-[1.75]" />
                      <span>Sao chép</span>
                    </button>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-surface border border-hairline space-y-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-muted">
                    Người đặt giá bị gắn cờ
                  </p>
                  <p className="text-sm font-bold text-ink truncate">
                    {bidderUser?.name || `Người dùng #${detail.bidderId.slice(0, 8)}`}
                  </p>
                  <p className="num text-xs text-muted break-all">
                    {detail.bidderId}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <Link
                      to={`/admin/users?search=${encodeURIComponent(bidderSearchQuery)}`}
                      onClick={onClose}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-danger-strong hover:underline"
                    >
                      <UserCog className="w-3.5 h-3.5 stroke-[2]" />
                      <span>Kiểm tra / Khóa tài khoản</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopy(detail.bidderId, 'mã người dùng')
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-ink"
                    >
                      <Copy className="w-3.5 h-3.5 stroke-[1.75]" />
                      <span>Sao chép ID</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-soft border border-amber-border text-xs text-amber-strong">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 stroke-[2]" />
                <span>
                  Hệ thống vận hành theo nguyên tắc{' '}
                  <strong>Human-in-the-loop</strong>: AI không tự động khóa
                  tài khoản hay hủy phiên. Nút &ldquo;Xác nhận gian lận&rdquo;
                  chỉ chốt nhãn hồ sơ để lưu bằng chứng và phục vụ huấn luyện
                  lại mô hình.
                </span>
              </div>

              {/* Top Reasons (SHAP / Rules) */}
              <div className="space-y-3">
                <h3 className="text-sm font-extrabold text-ink">
                  Lý do cảnh báo chính (Top SHAP / Luật)
                </h3>
                {detail.reasons && detail.reasons.length > 0 ? (
                  <ul className="space-y-2">
                    {detail.reasons.map((code, idx) => (
                      <li
                        key={`${code}-${idx}`}
                        className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-surface-low border border-hairline"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="w-6 h-6 rounded-full bg-danger-soft text-danger-strong text-xs font-bold flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <span className="text-sm font-semibold text-ink">
                            {getFraudReasonLabel(code)}
                          </span>
                        </div>
                        <code className="num text-[11px] px-2 py-0.5 rounded bg-surface border border-hairline text-muted">
                          {code}
                        </code>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted italic">
                    Không có mã lý do chi tiết đính kèm.
                  </p>
                )}
              </div>

              {/* Behavioral Features Table */}
              <div className="space-y-3">
                <h3 className="text-sm font-extrabold text-ink">
                  Các chỉ số hành vi chi tiết
                </h3>
                <div className="rounded-xl border border-hairline overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-surface-low text-xs font-bold uppercase tracking-wider text-muted">
                      <tr>
                        <th className="px-4 py-2.5 text-left">Đặc trưng</th>
                        <th className="px-4 py-2.5 text-right">Giá trị ghi nhận</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-hairline">
                      {featureEntries.length === 0 ? (
                        <tr>
                          <td
                            colSpan={2}
                            className="px-4 py-4 text-center text-muted text-xs"
                          >
                            Không có dữ liệu đặc trưng.
                          </td>
                        </tr>
                      ) : (
                        featureEntries.map(([key, val]) => (
                          <tr key={key} className="hover:bg-surface-low/60">
                            <td className="px-4 py-2.5">
                              <p className="font-medium text-ink">
                                {FRAUD_FEATURE_LABELS[key] ?? key}
                              </p>
                              <p className="num text-[11px] text-muted">{key}</p>
                            </td>
                            <td className="px-4 py-2.5 text-right num font-semibold text-ink">
                              {formatFraudFeatureValue(key, val)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Review Form / Audit Summary */}
              <div className="pt-2 border-t border-hairline">
                {detail.status === 'PENDING' ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor="fraud-review-note"
                        className="text-sm font-extrabold text-ink"
                      >
                        Kết luận thẩm định (bắt buộc)
                      </label>
                      <span
                        className={`num text-xs font-semibold ${
                          trimmedNote.length > MAX_NOTE_LENGTH
                            ? 'text-danger-strong'
                            : 'text-muted'
                        }`}
                      >
                        {trimmedNote.length}/{MAX_NOTE_LENGTH}
                      </span>
                    </div>

                    <textarea
                      id="fraud-review-note"
                      rows={3}
                      value={note}
                      disabled={isSubmitting}
                      onChange={(e) => {
                        setNote(e.target.value);
                        if (formError) setFormError(null);
                      }}
                      placeholder="Ví dụ: Đã đối chiếu lịch sử đặt giá, tài khoản chỉ đẩy giá cho cùng 1 người bán rồi bỏ phiên..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-surface border border-outline text-sm text-ink placeholder:text-subtle focus:outline-none focus:border-primary transition-colors resize-none"
                    />

                    {formError && (
                      <p
                        className="text-xs font-semibold text-danger-strong"
                        role="alert"
                      >
                        {formError}
                      </p>
                    )}

                    <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-2.5 pt-1">
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => void handleReview('DISMISSED')}
                        className="h-11 px-4 rounded-xl border border-outline bg-surface hover:border-ink text-sm font-bold text-ink inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                      >
                        <XCircle className="w-4 h-4 stroke-[1.75]" />
                        <span>Bỏ qua cảnh báo</span>
                      </button>
                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => void handleReview('CONFIRMED')}
                        className="h-11 px-4 rounded-xl bg-danger-strong hover:bg-danger-strong/90 text-white text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-4 h-4 stroke-[1.75]" />
                        <span>Xác nhận gian lận</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-surface-low border border-hairline space-y-2 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-ink">
                        Kết quả thẩm định đã lưu
                      </span>
                      {statusMeta && (
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted">
                      Người duyệt:{' '}
                      <span className="num font-semibold text-ink">
                        {detail.reviewedBy
                          ? `#${detail.reviewedBy.slice(0, 8)}`
                          : 'Không rõ'}
                      </span>
                      {detail.reviewedAt && (
                        <> · Lúc {formatLocalTime(detail.reviewedAt)}</>
                      )}
                    </p>
                    <p className="text-ink whitespace-pre-wrap bg-surface border border-hairline rounded-lg p-3 text-sm">
                      {detail.note || 'Không có ghi chú.'}
                    </p>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
