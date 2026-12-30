import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import type { FraudCaseStatus } from '@/api/ai.api';
import {
  useAdminFraudCases,
  useAdminFraudStats,
} from '@/features/ai/hooks/useAdminFraud';
import {
  FRAUD_STATUS_META,
  getFraudReasonLabel,
} from '@/features/ai/utils/fraudLabels';
import { formatLocalTime } from '@/lib/time';
import {
  EmptyState,
  ErrorState,
  SkeletonTableRow,
} from '@/components/common';
import { FraudCaseDetailModal } from './FraudCaseDetailModal';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Eye,
  RefreshCw,
  ShieldAlert,
  XCircle,
} from 'lucide-react';

const PAGE_SIZE = 20;

const FILTER_OPTIONS: { value: FraudCaseStatus | ''; label: string }[] = [
  { value: '', label: 'Tất cả' },
  { value: 'PENDING', label: 'Chờ duyệt' },
  { value: 'CONFIRMED', label: 'Xác nhận gian lận' },
  { value: 'DISMISSED', label: 'Đã bỏ qua' },
];

export const FraudCasesPanel: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [statusFilter, setStatusFilter] = useState<FraudCaseStatus | ''>('');
  const [page, setPage] = useState(1);

  const selectedCaseId = searchParams.get('caseId');

  const {
    data: stats,
    isFetching: isFetchingStats,
    refetch: refetchStats,
  } = useAdminFraudStats(true);

  const {
    data: casePage,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useAdminFraudCases(
    {
      status: statusFilter || undefined,
      page,
      pageSize: PAGE_SIZE,
    },
    true
  );

  const items = casePage?.items ?? [];
  const total = casePage?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);

  const handleOpenCase = (caseId: string) => {
    const next = new URLSearchParams(searchParams);
    next.set('caseId', caseId);
    setSearchParams(next, { replace: false });
  };

  const handleCloseModal = () => {
    if (!searchParams.has('caseId')) return;
    const next = new URLSearchParams(searchParams);
    next.delete('caseId');
    setSearchParams(next, { replace: true });
  };

  const handleToggleStatus = (nextStatus: FraudCaseStatus | '') => {
    setStatusFilter((prev) => (prev === nextStatus ? '' : nextStatus));
    setPage(1);
  };

  const handleRefreshAll = () => {
    void refetch();
    void refetchStats();
  };

  const handleCopy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`Đã sao chép ${label}`);
    } catch {
      toast.error('Không thể sao chép tự động');
    }
  };

  const pendingCount = stats?.pending ?? 0;
  const confirmedCount = stats?.confirmed ?? 0;
  const dismissedCount = stats?.dismissed ?? 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-ink flex items-center gap-2.5">
            <ShieldAlert className="w-7 h-7 text-danger-strong stroke-[1.75]" />
            <span>Cảnh báo gian lận (AI)</span>
          </h1>
          <p className="text-sm text-muted mt-1">
            Giám sát các trường hợp nghi ngờ đẩy giá ảo (Shill Bidding) do mô
            hình Random Forest &amp; luật tĩnh phát hiện sau phiên đấu giá.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefreshAll}
          disabled={isFetching || isFetchingStats}
          className="h-10 px-4 rounded-xl border border-outline bg-surface hover:border-primary text-sm font-semibold text-ink inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 shrink-0"
        >
          <RefreshCw
            className={`w-4 h-4 stroke-[1.75] ${
              isFetching || isFetchingStats ? 'animate-spin' : ''
            }`}
          />
          <span>Làm mới</span>
        </button>
      </div>

      {/* 3 Interactive Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => handleToggleStatus('PENDING')}
          className={`text-left p-5 rounded-2xl border transition-all ${
            statusFilter === 'PENDING'
              ? 'bg-amber-soft border-amber-strong shadow-xs'
              : 'bg-surface border-hairline hover:border-amber-border'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-strong">
              Chờ duyệt
            </span>
            <Clock className="w-5 h-5 text-amber-strong stroke-[1.75]" />
          </div>
          <p className="num text-3xl font-extrabold text-ink mt-2">
            {pendingCount}
          </p>
          <p className="text-xs text-muted mt-1">Hồ sơ cần Admin thẩm định</p>
        </button>

        <button
          type="button"
          onClick={() => handleToggleStatus('CONFIRMED')}
          className={`text-left p-5 rounded-2xl border transition-all ${
            statusFilter === 'CONFIRMED'
              ? 'bg-danger-soft border-danger-strong shadow-xs'
              : 'bg-surface border-hairline hover:border-danger-border'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-danger-strong">
              Xác nhận gian lận
            </span>
            <CheckCircle2 className="w-5 h-5 text-danger-strong stroke-[1.75]" />
          </div>
          <p className="num text-3xl font-extrabold text-ink mt-2">
            {confirmedCount}
          </p>
          <p className="text-xs text-muted mt-1">Đã chốt nhãn vi phạm</p>
        </button>

        <button
          type="button"
          onClick={() => handleToggleStatus('DISMISSED')}
          className={`text-left p-5 rounded-2xl border transition-all ${
            statusFilter === 'DISMISSED'
              ? 'bg-surface-low border-ink shadow-xs'
              : 'bg-surface border-hairline hover:border-outline'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-muted">
              Đã bỏ qua
            </span>
            <XCircle className="w-5 h-5 text-muted stroke-[1.75]" />
          </div>
          <p className="num text-3xl font-extrabold text-ink mt-2">
            {dismissedCount}
          </p>
          <p className="text-xs text-muted mt-1">Cảnh báo dương tính giả</p>
        </button>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {FILTER_OPTIONS.map((opt) => {
            const active = statusFilter === opt.value;
            return (
              <button
                key={opt.value || 'ALL'}
                type="button"
                onClick={() => {
                  setStatusFilter(opt.value);
                  setPage(1);
                }}
                className={`h-9 px-3.5 rounded-full text-xs sm:text-sm font-semibold border transition-colors ${
                  active
                    ? 'bg-primary text-white border-primary'
                    : 'bg-surface text-ink border-hairline hover:border-primary'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <span className="num text-xs text-muted font-medium">
          Tổng cộng: {total} hồ sơ
        </span>
      </div>

      {/* Table Card */}
      <div className="bg-surface border border-hairline rounded-2xl shadow-xs overflow-hidden">
        {isError ? (
          <div className="p-6">
            <ErrorState
              title="Không thể tải danh sách cảnh báo gian lận"
              error={error}
              onRetry={handleRefreshAll}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-sm">
              <thead className="bg-surface-low border-b border-hairline text-xs font-bold uppercase tracking-wider text-muted">
                <tr>
                  <th className="px-4 py-3 text-left">Hồ sơ</th>
                  <th className="px-4 py-3 text-left">Phiên đấu giá</th>
                  <th className="px-4 py-3 text-left">Người đặt giá</th>
                  <th className="px-4 py-3 text-left">Điểm rủi ro</th>
                  <th className="px-4 py-3 text-left">Lý do chính</th>
                  <th className="px-4 py-3 text-left">Mô hình</th>
                  <th className="px-4 py-3 text-left">Trạng thái</th>
                  <th className="px-4 py-3 text-left">Thời gian</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, idx) => (
                    <SkeletonTableRow key={idx} columns={9} />
                  ))
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="p-6">
                      <EmptyState
                        title={
                          statusFilter
                            ? 'Không có hồ sơ ở trạng thái này'
                            : 'Chưa có cảnh báo gian lận nào'
                        }
                        description="Khi AI phát hiện hành vi đặt giá bất thường sau khi phiên kết thúc (auction.ended), hồ sơ sẽ xuất hiện tại đây."
                      />
                    </td>
                  </tr>
                ) : (
                  items.map((item) => {
                    const scorePct = Math.max(
                      0,
                      Math.min(100, item.score * 100)
                    );
                    const statusMeta = FRAUD_STATUS_META[item.status];
                    const reasons = item.reasons ?? [];
                    const topReason = reasons[0];
                    const extraReasons = Math.max(0, reasons.length - 1);

                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-surface-low/60 transition-colors"
                      >
                        <td className="px-4 py-3.5 num font-bold text-ink">
                          #{item.id.slice(0, 8)}
                        </td>
                        <td className="px-4 py-3.5">
                          <Link
                            to={`/auctions/${item.auctionId}`}
                            className="num font-semibold text-primary hover:underline"
                          >
                            #{item.auctionId.slice(0, 8)}
                          </Link>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="inline-flex items-center gap-1.5">
                            <span className="num text-ink font-medium">
                              #{item.bidderId.slice(0, 8)}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopy(item.bidderId, 'mã người dùng')
                              }
                              title="Sao chép đầy đủ UUID"
                              className="p-1 rounded text-muted hover:text-ink hover:bg-surface-low"
                            >
                              <Copy className="w-3.5 h-3.5 stroke-[1.75]" />
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="space-y-1 min-w-[96px]">
                            <span className="num font-extrabold text-danger-strong text-xs">
                              {scorePct.toFixed(1)}%
                            </span>
                            <div className="h-1.5 w-full rounded-full bg-surface-low overflow-hidden">
                              <div
                                className="h-full rounded-full bg-danger-strong"
                                style={{ width: `${scorePct}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 max-w-[220px]">
                          {topReason ? (
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span
                                title={getFraudReasonLabel(topReason)}
                                className="text-xs font-medium text-ink truncate"
                              >
                                {getFraudReasonLabel(topReason)}
                              </span>
                              {extraReasons > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-surface-low border border-hairline text-[10px] font-bold text-muted shrink-0">
                                  +{extraReasons}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-xs text-muted">
                              Xem chi tiết
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="num text-[11px] font-semibold text-muted bg-surface-low border border-hairline px-2 py-0.5 rounded-full whitespace-nowrap">
                            {item.modelVersion}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-bold border whitespace-nowrap ${statusMeta.badgeClass}`}
                          >
                            {statusMeta.label}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 num text-xs text-muted whitespace-nowrap">
                          {formatLocalTime(item.flaggedAt ?? item.createdAt)}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => handleOpenCase(item.id)}
                            className={`h-8 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                              item.status === 'PENDING'
                                ? 'bg-primary hover:bg-primary-hover text-white'
                                : 'bg-surface border border-outline hover:border-primary text-ink'
                            }`}
                          >
                            <Eye className="w-3.5 h-3.5 stroke-[1.75]" />
                            <span>
                              {item.status === 'PENDING'
                                ? 'Xem & duyệt'
                                : 'Chi tiết'}
                            </span>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {!isError && total > PAGE_SIZE && (
          <div className="px-4 py-3 border-t border-hairline flex items-center justify-between gap-4 bg-surface-low/50">
            <span className="num text-xs text-muted">
              Trang {currentPage} / {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentPage <= 1 || isFetching}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-8 px-3 rounded-lg border border-outline bg-surface hover:border-primary text-xs font-semibold text-ink inline-flex items-center gap-1 disabled:opacity-50"
              >
                <ChevronLeft className="w-4 h-4 stroke-[1.75]" />
                <span>Trước</span>
              </button>
              <button
                type="button"
                disabled={currentPage >= totalPages || isFetching}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="h-8 px-3 rounded-lg border border-outline bg-surface hover:border-primary text-xs font-semibold text-ink inline-flex items-center gap-1 disabled:opacity-50"
              >
                <span>Sau</span>
                <ChevronRight className="w-4 h-4 stroke-[1.75]" />
              </button>
            </div>
          </div>
        )}
      </div>

      <FraudCaseDetailModal
        caseId={selectedCaseId}
        onClose={handleCloseModal}
      />
    </div>
  );
};
