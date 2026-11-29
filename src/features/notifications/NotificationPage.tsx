import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { Notification, NotificationFilterStatus } from '@/contracts/api.generated';
import { formatLocalTime } from '@/lib/time';
import { EmptyState } from '@/components/common/EmptyState';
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
  Bell,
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
          setActionError(
            err instanceof Error
              ? err.message
              : 'Không thể đánh dấu đã đọc. Vui lòng thử lại.'
          );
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
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-indigo-100 text-indigo-600 rounded-xl">
            <Bell className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
              Trung tâm thông báo
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">
              {unreadCount > 0
                ? `Bạn có ${unreadCount} thông báo chưa đọc`
                : 'Tất cả thông báo đã được đọc'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setActionError(null);
            void refetch();
          }}
          disabled={isFetching}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60 transition shadow-xs"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`}
          />
          Làm mới
        </button>
      </div>

      {/* Filter Tabs */}
      <div
        className="flex flex-wrap items-center gap-2 bg-white border border-slate-200 rounded-2xl p-2 shadow-xs"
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
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${isSelected
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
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
          className="flex items-center gap-2.5 p-4 rounded-2xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800"
          role="alert"
        >
          <AlertCircle className="h-4 w-4 text-red-600 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* 1. Loading Skeleton */}
      {isLoading && (
        <div className="space-y-3 animate-pulse">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-24 bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5"
            >
              <div className="h-4 bg-slate-200 rounded w-1/4" />
              <div className="h-4 bg-slate-200 rounded w-2/3" />
              <div className="h-3 bg-slate-200 rounded w-1/2" />
            </div>
          ))}
        </div>
      )}

      {/* 2. Error State */}
      {!isLoading && isError && (
        <div className="max-w-lg mx-auto my-12 p-8 text-center bg-white border border-red-200 rounded-2xl shadow-xs space-y-4">
          <div className="inline-flex p-3 bg-red-50 text-red-600 rounded-2xl">
            <AlertCircle className="h-8 w-8" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">
            Không thể tải danh sách thông báo
          </h2>
          <p className="text-xs sm:text-sm text-slate-500">
            {error instanceof Error
              ? error.message
              : 'Không thể kết nối đến máy chủ. Vui lòng thử lại sau.'}
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="inline-flex items-center gap-2 px-4 py-2 bg-red-600 text-white text-xs font-semibold rounded-xl hover:bg-red-700 transition"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Thử lại
          </button>
        </div>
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

      {/* 4. Notification List */}
      {!isLoading && !isError && items.length > 0 && (
        <div className="space-y-4">
          <div
            className={`space-y-2.5 transition-opacity ${isFetching ? 'opacity-65' : 'opacity-100'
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
                  className={`w-full text-left rounded-2xl border p-4 sm:p-5 transition flex items-start gap-3.5 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 ${!item.isRead
                      ? 'bg-indigo-50/40 border-indigo-200 hover:border-indigo-300 shadow-xs'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                    }`}
                >
                  <div className="pt-1 shrink-0">
                    {!item.isRead ? (
                      <span
                        className="block h-2.5 w-2.5 rounded-full bg-indigo-600"
                        title="Chưa đọc"
                      />
                    ) : (
                      <CheckCircle2
                        className="h-4 w-4 text-slate-400"
                        aria-label="Đã đọc"
                      />
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border ${typeMeta.badgeClass}`}
                      >
                        {typeMeta.label}
                      </span>
                      <span
                        className="text-xs text-slate-400"
                        title={formatLocalTime(item.createdAt)}
                      >
                        {formatRelativeNotificationTime(item.createdAt)}
                      </span>
                    </div>

                    <h2
                      className={`text-sm sm:text-base ${!item.isRead
                          ? 'font-bold text-slate-900'
                          : 'font-semibold text-slate-700'
                        }`}
                    >
                      {item.title}
                    </h2>

                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {item.message}
                    </p>

                    {target && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 pt-0.5">
                        Xem chi tiết
                        <ExternalLink className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-200">
              <p className="text-xs text-slate-500">
                Trang <span className="font-semibold text-slate-800">{filters.page}</span> /{' '}
                <span className="font-semibold text-slate-800">{totalPages}</span> (Tổng{' '}
                {total} thông báo)
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handlePageChange(filters.page - 1)}
                  disabled={filters.page <= 1}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Trước
                </button>
                <button
                  type="button"
                  onClick={() => handlePageChange(filters.page + 1)}
                  disabled={filters.page >= totalPages}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition"
                >
                  Sau
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
