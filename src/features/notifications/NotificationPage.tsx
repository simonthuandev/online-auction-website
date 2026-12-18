import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import type {
  Notification,
  NotificationFilterStatus,
} from '@/contracts/api.generated';
import { formatLocalTime } from '@/lib/time';
import { EmptyState, ErrorState, Skeleton } from '@/components/common';
import {
  useDeleteAllNotifications,
  useDeleteNotification,
  useMarkAllRead,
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
import { useNotificationToastMute } from './utils/notificationMute';
import { ClearNotificationsModal } from './components/ClearNotificationsModal';
import {
  AlertCircle,
  BellOff,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  RefreshCw,
  Trash2,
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
  const [clearModalOpen, setClearModalOpen] = useState(false);

  const filters = parseNotificationFilters(searchParams);
  const { isMuted, statusLabel: muteStatusLabel, setPreset } =
    useNotificationToastMute();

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
  const markAllReadMutation = useMarkAllRead();
  const deleteMutation = useDeleteNotification();
  const deleteAllMutation = useDeleteAllNotifications();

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

  const handleMarkOneRead = (
    event: React.MouseEvent,
    notification: Notification
  ) => {
    event.stopPropagation();
    if (notification.isRead) return;
    setActionError(null);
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
  };

  const handleDeleteOne = (event: React.MouseEvent, id: string) => {
    event.stopPropagation();
    setActionError(null);
    deleteMutation.mutate(id, {
      onSuccess: () => {
        toast.success('Đã xóa thông báo.');
      },
      onError: (err) => {
        const msg =
          err instanceof Error ? err.message : 'Không thể xóa thông báo.';
        setActionError(msg);
        toast.error(msg);
      },
    });
  };

  const handleMarkAllRead = () => {
    setActionError(null);
    markAllReadMutation.mutate(undefined, {
      onSuccess: () => {
        toast.success('Đã đánh dấu tất cả thông báo là đã đọc.');
      },
      onError: (err) => {
        const msg =
          err instanceof Error
            ? err.message
            : 'Không thể đánh dấu tất cả đã đọc.';
        setActionError(msg);
        toast.error(msg);
      },
    });
  };

  const handleConfirmDeleteAll = () => {
    setActionError(null);
    deleteAllMutation.mutate(undefined, {
      onSuccess: () => {
        setClearModalOpen(false);
        toast.success('Đã xóa toàn bộ thông báo.');
      },
      onError: (err) => {
        const msg =
          err instanceof Error ? err.message : 'Không thể xóa tất cả thông báo.';
        setActionError(msg);
        toast.error(msg);
      },
    });
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-5">
        <div className="space-y-1.5">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.02em] text-ink">
            Trung tâm thông báo
          </h1>
          <p className="text-sm sm:text-base text-muted">
            {unreadCount > 0 ? (
              <>
                Bạn có{' '}
                <span className="num font-bold text-danger-strong">
                  {unreadCount}
                </span>{' '}
                thông báo chưa đọc
              </>
            ) : (
              'Tất cả thông báo đã được đọc'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleMarkAllRead}
            disabled={unreadCount === 0 || markAllReadMutation.isPending}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl border border-outline bg-surface text-xs sm:text-sm font-semibold text-ink hover:border-primary disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
          >
            <CheckCheck className="h-4 w-4 stroke-[1.75]" />
            <span>Đánh dấu tất cả đã đọc</span>
          </button>

          <button
            type="button"
            onClick={() => setClearModalOpen(true)}
            disabled={total === 0 || deleteAllMutation.isPending}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl border border-danger-border bg-surface text-xs sm:text-sm font-semibold text-danger-strong hover:bg-danger-soft disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
          >
            <Trash2 className="h-4 w-4 stroke-[1.75]" />
            <span>Xóa tất cả</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActionError(null);
              void refetch();
            }}
            disabled={isFetching}
            className="inline-flex items-center gap-2 h-10 px-4 rounded-xl border border-outline bg-surface text-xs sm:text-sm font-semibold text-ink hover:border-primary disabled:opacity-60 transition-colors"
          >
            <RefreshCw
              className={`h-4 w-4 stroke-[1.75] ${
                isFetching ? 'animate-spin' : ''
              }`}
            />
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {/* Toast Mute Notice Banner */}
      {isMuted && muteStatusLabel && (
        <div
          className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 rounded-xl bg-amber-soft border border-amber-border text-sm text-amber-strong"
          role="status"
        >
          <div className="flex items-center gap-2">
            <BellOff className="h-4 w-4 shrink-0 stroke-[1.75]" />
            <span>
              <strong>{muteStatusLabel}.</strong> Thông báo mới vẫn được lưu tại
              đây và cập nhật trên chuông.
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setPreset('off');
              toast.success('Đã bật lại popup thông báo đẩy.');
            }}
            className="font-bold underline hover:text-ink transition-colors"
          >
            Bật lại thông báo đẩy
          </button>
        </div>
      )}

      {/* Filter Tabs */}
      <div
        className="inline-flex flex-wrap items-center gap-1 p-1.5 rounded-xl bg-surface-low border border-hairline"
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
              className={`px-4 py-2 rounded-lg text-sm transition-all ${
                isSelected
                  ? 'bg-surface text-ink font-bold shadow-xs'
                  : 'text-muted hover:text-ink font-semibold'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Action Error Alert */}
      {actionError && (
        <div
          className="flex items-center gap-2.5 p-4 rounded-xl bg-danger-soft border border-danger-border text-sm text-danger-strong"
          role="alert"
        >
          <AlertCircle className="h-4 w-4 shrink-0 stroke-[1.75]" />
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

      {/* 4. Notification List */}
      {!isLoading && !isError && items.length > 0 && (
        <div className="space-y-4">
          <div
            className={`bg-surface border border-hairline rounded-2xl shadow-xs divide-y divide-hairline overflow-hidden transition-opacity ${
              isFetching ? 'opacity-65' : 'opacity-100'
            }`}
          >
            {items.map((item) => {
              const typeMeta = getNotificationTypeMeta(item.type);
              const target = getNotificationTarget(item.type, item.metadata);

              return (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleNotificationClick(item)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      handleNotificationClick(item);
                    }
                  }}
                  className={`w-full text-left p-5 transition-colors flex items-start gap-3.5 cursor-pointer focus:outline-hidden focus-visible:bg-surface-low ${
                    !item.isRead
                      ? 'bg-surface-low/80 hover:bg-surface-low'
                      : 'bg-surface hover:bg-surface-low/40'
                  }`}
                >
                  <div className="pt-1.5 shrink-0">
                    {!item.isRead ? (
                      <span
                        className="block h-2.5 w-2.5 rounded-full bg-danger"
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
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${typeMeta.badgeClass}`}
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
                      className={`text-base ${
                        !item.isRead
                          ? 'font-bold text-ink'
                          : 'font-semibold text-ink/85'
                      }`}
                    >
                      {item.title || 'Thông báo hệ thống'}
                    </h2>

                    <p className="text-sm text-muted leading-relaxed">
                      {item.message || ''}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      {target ? (
                        <span className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-primary">
                          Xem chi tiết
                          <ExternalLink className="h-3.5 w-3.5 stroke-[1.75]" />
                        </span>
                      ) : (
                        <span />
                      )}

                      <div className="flex items-center gap-2">
                        {!item.isRead && (
                          <button
                            type="button"
                            onClick={(e) => handleMarkOneRead(e, item)}
                            className="inline-flex items-center gap-1 h-8 px-3 rounded-lg border border-outline bg-surface text-xs font-semibold text-ink hover:border-emerald-strong hover:text-emerald-strong transition-colors"
                          >
                            <Check className="h-3.5 w-3.5 stroke-[2]" />
                            <span>Đánh dấu đã đọc</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => handleDeleteOne(e, item.id)}
                          aria-label="Xóa thông báo"
                          className="inline-flex items-center gap-1 h-8 px-3 rounded-lg border border-outline bg-surface text-xs font-semibold text-muted hover:border-danger-strong hover:text-danger-strong transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5 stroke-[1.75]" />
                          <span>Xóa</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <p className="text-sm text-muted">
                Trang{' '}
                <span className="num font-bold text-ink">
                  {filters.page}
                </span>{' '}
                / <span className="num font-bold text-ink">{totalPages}</span>{' '}
                (<span className="num">{total}</span> thông báo)
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handlePageChange(filters.page - 1)}
                  disabled={filters.page <= 1}
                  className="inline-flex items-center gap-1 h-10 px-3.5 rounded-lg border border-outline bg-surface text-sm font-semibold text-ink hover:border-primary disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft className="h-4 w-4 stroke-[1.75]" />
                  Trước
                </button>
                <button
                  type="button"
                  onClick={() => handlePageChange(filters.page + 1)}
                  disabled={filters.page >= totalPages}
                  className="inline-flex items-center gap-1 h-10 px-3.5 rounded-lg border border-outline bg-surface text-sm font-semibold text-ink hover:border-primary disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Sau
                  <ChevronRight className="h-4 w-4 stroke-[1.75]" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <ClearNotificationsModal
        isOpen={clearModalOpen}
        isSubmitting={deleteAllMutation.isPending}
        onConfirm={handleConfirmDeleteAll}
        onClose={() => setClearModalOpen(false)}
      />
    </div>
  );
};
