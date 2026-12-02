import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import type { Notification, NotificationFilterStatus } from '@/contracts/api.generated';
import { formatLocalTime } from '@/lib/time';
import { EmptyState, ErrorState, Skeleton } from '@/components/common';
import {
  useMarkRead,
  useNotifications,
  useUnreadCount,
} from './hooks/useNotifications';
import {
  buildNotificationSearchParams,
  formatRelativeNotificationTime,
  getNotificationTarget,
  getNotificationTypeMeta,
  parseNotificationFilters,
} from './utils/notificationHelpers';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';

const FILTER_TABS: Array<{
  label: string;
  value?: NotificationFilterStatus;
}> = [
  { label: 'Tất cả', value: undefined },
  { label: 'Chưa đọc', value: 'UNREAD' },
  { label: 'Đã đọc', value: 'READ' },
];

export const NotificationPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const [actionError, setActionError] = useState<string | null>(null);

  const filters = parseNotificationFilters(searchParams);

  const {
    data: notifPage,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useNotifications(filters, true);

  const { data: unreadCount = 0 } = useUnreadCount(true);
  const markReadMutation = useMarkRead();

  const items = notifPage?.items ?? [];
  const total = notifPage?.total ?? 0;
  const pageSize = notifPage?.pageSize ?? filters.pageSize;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const handleFilterChange = (status?: NotificationFilterStatus) => {
    setActionError(null);
    const nextParams = buildNotificationSearchParams({
      page: 1,
      pageSize: filters.pageSize,
      status,
    });
    setSearchParams(nextParams);
  };

  const handlePageChange = (nextPage: number) => {
    if (nextPage < 1 || nextPage > totalPages) return;
    const nextParams = buildNotificationSearchParams({
      ...filters,
      page: nextPage,
    });
    setSearchParams(nextParams);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNotificationClick = (notification: Notification) => {
    setActionError(null);
    if (!notification.isRead) {
      markReadMutation.mutate(notification.id, {
        onError: (err) => {
          const msg =
            err instanceof Error
              ? err.message
              : 'Không thể đánh dấu đã đọc. Vui lòng thử lại.';
          setActionError(msg);
          toast.error(msg);
        },
      });
    }

    const target = getNotificationTarget(
      notification.type,
      notification.metadata
    );
    if (target) {
      navigate(target);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      {/* Header (strictly NO "Đánh dấu tất cả đã đọc" button per MVP guardrail) */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-5">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-[-0.02em] text-ink">
            Trung tâm thông báo
          </h1>
          <p className="text-xs sm:text-sm text-muted">
            {unreadCount > 0 ? (
              <>
                Bạn có{' '}
                <span className="num font-semibold text-vermilion">
                  {unreadCount}
                </span>{' '}
                thông báo chưa đọc
              </>
            ) : (
              'Tất cả thông báo đã được đọc'
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setActionError(null);
            void refetch();
          }}
          disabled={isFetching}
          className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg border border-hairline bg-surface text-xs font-medium text-ink hover:border-ink disabled:opacity-60 transition-colors"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 stroke-[1.5] ${isFetching ? 'animate-spin' : ''}`}
          />
          Làm mới
        </button>
      </div>

      {/* Filter Tabs */}
      <div
        className="flex flex-wrap items-center gap-1.5"
        role="tablist"
        aria-label="Lọc thông báo"
      >
        {FILTER_TABS.map((tab) => {
          const isSelected = filters.status === tab.value;
          return (
            <button
              key={tab.label}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => handleFilterChange(tab.value)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                isSelected
                  ? 'bg-ink text-white border-ink'
                  : 'bg-surface text-muted border-hairline hover:border-ink hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Action Error Alert (e.g. markRead rollback) */}
      {actionError && (
        <div
          className="flex items-center gap-2.5 p-3.5 rounded-lg bg-vermilion/10 border border-vermilion/25 text-xs sm:text-sm text-vermilion"
          role="alert"
        >
          <AlertCircle className="h-4 w-4 shrink-0 stroke-[1.5]" />
          <span>{actionError}</span>
        </div>
      )}

      {/* 1. Loading Skeleton */}
      {isLoading && (
        <div className="bg-surface border border-hairline rounded-lg divide-y divide-hairline overflow-hidden">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="p-4 sm:p-5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-3.5 w-20" />
              </div>
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3.5 w-1/2" />
            </div>
          ))}
        </div>
      )}

      {/* 2. Error State */}
      {!isLoading && isError && (
        <ErrorState
          title="Không thể tải danh sách thông báo"
          error={error}
          onRetry={() => void refetch()}
        />
      )}

      {/* 3. Empty State */}
      {!isLoading && !isError && items.length === 0 && (
        <EmptyState
          title="Không có thông báo"
          description={
            filters.status === 'UNREAD'
              ? 'Bạn đã đọc tất cả thông báo.'
              : filters.status === 'READ'
                ? 'Chưa có thông báo nào đã đọc.'
                : 'Các cập nhật về phiên đấu giá và đơn hàng sẽ xuất hiện tại đây.'
          }
          actionText={filters.status ? 'Xem tất cả thông báo' : undefined}
          onAction={
            filters.status ? () => handleFilterChange(undefined) : undefined
          }
        />
      )}

      {/* 4. Notification List (Single flat hairline surface) */}
      {!isLoading && !isError && items.length > 0 && (
        <div className="space-y-4">
          <div
            className={`bg-surface border border-hairline rounded-lg divide-y divide-hairline overflow-hidden transition-opacity ${
              isFetching ? 'opacity-65' : 'opacity-100'
            }`}
          >
            {items.map((item) => {
              const typeMeta = getNotificationTypeMeta(item.type);
              const target = getNotificationTarget(item.type, item.metadata);

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNotificationClick(item)}
                  className={`w-full text-left p-4 sm:p-5 transition-colors flex items-start gap-3.5 focus:outline-hidden focus-visible:bg-stone ${
                    !item.isRead
                      ? 'bg-stone/50 hover:bg-stone/80'
                      : 'bg-surface hover:bg-canvas/70'
                  }`}
                >
                  <div className="pt-1.5 shrink-0">
                    {!item.isRead ? (
                      <span
                        className="block h-2 w-2 rounded-full bg-vermilion"
                        title="Chưa đọc"
                      />
                    ) : (
                      <CheckCircle2
                        className="h-4 w-4 text-muted stroke-[1.5]"
                        aria-label="Đã đọc"
                      />
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-semibold border whitespace-nowrap ${typeMeta.badgeClass}`}
                      >
                        {typeMeta.label}
                      </span>
                      <span
                        className="num text-xs text-muted"
                        title={
                          item.createdAt
                            ? formatLocalTime(item.createdAt)
                            : undefined
                        }
                      >
                        {formatRelativeNotificationTime(item.createdAt)}
                      </span>
                    </div>

                    <h2
                      className={`text-sm sm:text-base ${
                        !item.isRead
                          ? 'font-bold text-ink'
                          : 'font-semibold text-ink/80'
                      }`}
                    >
                      {item.title || 'Thông báo hệ thống'}
                    </h2>

                    <p className="text-xs sm:text-sm text-muted leading-relaxed">
                      {item.message || ''}
                    </p>

                    {target && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-vermilion pt-0.5">
                        Xem chi tiết
                        <ExternalLink className="h-3 w-3 stroke-[1.5]" />
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <p className="text-xs text-muted">
                Trang{' '}
                <span className="num font-semibold text-ink">
                  {filters.page}
                </span>{' '}
                / <span className="num font-semibold text-ink">{totalPages}</span>{' '}
                (<span className="num">{total}</span> thông báo)
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handlePageChange(filters.page - 1)}
                  disabled={filters.page <= 1}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-hairline bg-surface text-xs font-medium text-ink hover:border-ink disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft className="h-4 w-4 stroke-[1.5]" />
                  Trước
                </button>
                <button
                  type="button"
                  onClick={() => handlePageChange(filters.page + 1)}
                  disabled={filters.page >= totalPages}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-hairline bg-surface text-xs font-medium text-ink hover:border-ink disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Sau
                  <ChevronRight className="h-4 w-4 stroke-[1.5]" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
