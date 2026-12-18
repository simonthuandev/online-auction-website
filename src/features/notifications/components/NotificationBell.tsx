import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { useAppSelector } from '@/store';
import type { Notification } from '@/contracts/api.generated';
import {
  useDeleteAllNotifications,
  useDeleteNotification,
  useMarkAllRead,
  useMarkRead,
  useNotifications,
  useUnreadCount,
} from '../hooks/useNotifications';
import {
  formatRelativeNotificationTime,
  formatUnreadBadge,
  getNotificationTarget,
} from '../utils/notificationHelpers';
import {
  NOTIFICATION_MUTE_OPTIONS,
  type NotificationMutePreset,
  useNotificationToastMute,
} from '../utils/notificationMute';
import { ClearNotificationsModal } from './ClearNotificationsModal';
import { ErrorState, Skeleton, StatusBadge } from '@/components/common';
import { Bell, BellOff, Check, CheckCheck, Trash2 } from 'lucide-react';

export const NotificationBell: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAppSelector((state) => state.auth);
  const [isOpen, setIsOpen] = useState(false);
  const [isContextMenuOpen, setIsContextMenuOpen] = useState(false);
  const [clearModalOpen, setClearModalOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const { muteState, isMuted, statusLabel: muteStatusLabel, setPreset } =
    useNotificationToastMute();

  const { data: unreadCount = 0 } = useUnreadCount(isAuthenticated);
  const {
    data: notifPage,
    isLoading,
    isError,
    error,
    refetch,
  } = useNotifications({ page: 1, pageSize: 8 }, isAuthenticated && isOpen);
  const markReadMutation = useMarkRead();
  const markAllReadMutation = useMarkAllRead();
  const deleteMutation = useDeleteNotification();
  const deleteAllMutation = useDeleteAllNotifications();

  // Close dropdown and context menu on outside click or Escape key
  useEffect(() => {
    if (!isOpen && !isContextMenuOpen) return;

    const handleMouseDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
        setIsContextMenuOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        setIsContextMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, isContextMenuOpen]);

  if (!isAuthenticated) {
    return (
      <Link
        to="/login?redirect=%2Fnotifications"
        className="relative p-2 text-ink hover:text-primary hover:bg-surface-low rounded-lg transition-colors"
        aria-label="Thông báo"
        title="Đăng nhập để xem thông báo"
      >
        <Bell className="h-5 w-5 stroke-[1.5]" />
      </Link>
    );
  }

  const badgeText = formatUnreadBadge(unreadCount);
  const items = notifPage?.items ?? [];
  const hasItems = items.length > 0 || (notifPage?.total ?? 0) > 0;

  const isPresetActive = (preset: NotificationMutePreset) => {
    if (preset === 'off') return !isMuted;
    if (preset === 'forever') return muteState.mode === 'forever';
    return (
      muteState.mode === 'until' && isMuted && muteState.preset === preset
    );
  };

  const handleSelectMutePreset = (preset: NotificationMutePreset) => {
    setPreset(preset);
    setIsContextMenuOpen(false);
    if (preset === 'off') {
      toast.success('Đã bật lại popup thông báo đẩy.');
    } else if (preset === 'forever') {
      toast.info('Đã ẩn popup thông báo đẩy cho đến khi bạn bật lại.');
    } else {
      const label =
        NOTIFICATION_MUTE_OPTIONS.find((o) => o.preset === preset)?.label ?? '';
      toast.info(
        `Đã ẩn popup thông báo đẩy ${label.toLowerCase()}. Số chuông & hộp thư vẫn cập nhật.`
      );
    }
  };

  const handleItemClick = (notification: Notification) => {
    setIsOpen(false);
    if (!notification.isRead) {
      markReadMutation.mutate(notification.id);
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
    markReadMutation.mutate(notification.id, {
      onError: (err) => {
        toast.error(err.message || 'Không thể đánh dấu đã đọc.');
      },
    });
  };

  const handleDeleteOne = (event: React.MouseEvent, id: string) => {
    event.stopPropagation();
    deleteMutation.mutate(id, {
      onSuccess: () => {
        toast.success('Đã xóa thông báo.');
      },
      onError: (err) => {
        toast.error(err.message || 'Không thể xóa thông báo.');
      },
    });
  };

  const handleMarkAllRead = () => {
    markAllReadMutation.mutate(undefined, {
      onSuccess: () => {
        toast.success('Đã đánh dấu tất cả thông báo là đã đọc.');
      },
      onError: (err) => {
        toast.error(err.message || 'Không thể đánh dấu tất cả đã đọc.');
      },
    });
  };

  const handleConfirmDeleteAll = () => {
    deleteAllMutation.mutate(undefined, {
      onSuccess: () => {
        setClearModalOpen(false);
        toast.success('Đã xóa toàn bộ thông báo.');
      },
      onError: (err) => {
        toast.error(err.message || 'Không thể xóa tất cả thông báo.');
      },
    });
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => {
          setIsContextMenuOpen(false);
          setIsOpen((prev) => !prev);
        }}
        onContextMenu={(event) => {
          event.preventDefault();
          setIsOpen(false);
          setIsContextMenuOpen((prev) => !prev);
        }}
        aria-expanded={isOpen}
        aria-haspopup="true"
        aria-label={`Thông báo (${unreadCount} chưa đọc${
          isMuted ? ', đang ẩn popup' : ''
        })`}
        title={
          muteStatusLabel
            ? `${muteStatusLabel} · Chuột phải để tùy chỉnh`
            : 'Thông báo · Chuột phải để ẩn popup'
        }
        className={`relative p-2 rounded-lg transition-colors focus:outline-hidden ${
          isMuted
            ? 'text-muted hover:text-ink hover:bg-surface-low'
            : 'text-ink hover:text-primary hover:bg-surface-low'
        }`}
      >
        {isMuted ? (
          <BellOff className="h-5 w-5 stroke-[1.75]" />
        ) : (
          <Bell className="h-5 w-5 stroke-[1.75]" />
        )}
        {badgeText && (
          <span className="num absolute top-0.5 right-0 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-danger text-white text-[11px] font-bold leading-none">
            {badgeText}
          </span>
        )}
      </button>

      {/* Right-click Context Menu for Toast Mute */}
      {isContextMenuOpen && (
        <div
          className="absolute right-0 mt-2 w-64 bg-surface rounded-xl border border-hairline z-[60] py-1.5 overflow-hidden shadow-lg shadow-slate-900/10"
          role="menu"
          aria-label="Tùy chọn ẩn thông báo đẩy"
        >
          <div className="px-3.5 py-2.5 border-b border-hairline bg-surface-low">
            <p className="text-xs sm:text-sm font-bold text-ink">
              Ẩn thông báo đẩy (Popup)
            </p>
            <p className="text-xs text-muted mt-0.5">
              Số chuông &amp; hộp thư vẫn cập nhật bình thường.
            </p>
          </div>

          <div className="py-1">
            {NOTIFICATION_MUTE_OPTIONS.map((option, idx) => {
              const isOffOption = option.preset === 'off';
              const active = isPresetActive(option.preset);

              return (
                <React.Fragment key={option.preset}>
                  {isOffOption && idx > 0 && (
                    <div className="my-1 border-t border-hairline" />
                  )}
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={active}
                    onClick={() => handleSelectMutePreset(option.preset)}
                    className={`w-full px-3.5 py-2 text-left text-xs sm:text-sm flex items-center justify-between gap-2 transition-colors hover:bg-surface-low ${
                      active ? 'font-bold text-primary' : 'text-ink'
                    }`}
                  >
                    <span>{option.label}</span>
                    {active && (
                      <Check className="h-4 w-4 text-primary stroke-[2]" />
                    )}
                  </button>
                </React.Fragment>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Notification Dropdown */}
      {isOpen && (
        <div
          className="absolute right-0 mt-2 w-80 sm:w-[400px] bg-surface rounded-2xl border border-hairline shadow-xl shadow-slate-900/10 z-50 overflow-hidden"
          role="region"
          aria-label="Danh sách thông báo mới nhất"
        >
          {/* Header */}
          <div className="px-4 py-3.5 border-b border-hairline bg-surface-low space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm sm:text-base font-bold text-ink">
                Thông báo{' '}
                {unreadCount > 0 ? (
                  <span className="num text-xs sm:text-sm text-muted font-medium">
                    ({unreadCount} chưa đọc)
                  </span>
                ) : null}
              </span>
              <Link
                to="/notifications"
                onClick={() => setIsOpen(false)}
                className="text-xs sm:text-sm font-semibold text-primary hover:underline"
              >
                Xem tất cả
              </Link>
            </div>

            {muteStatusLabel && (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-amber-soft border border-amber-border text-xs text-amber-strong">
                <span className="inline-flex items-center gap-1.5 truncate">
                  <BellOff className="h-3.5 w-3.5 shrink-0 stroke-[1.5]" />
                  <span className="truncate">{muteStatusLabel}</span>
                </span>
                <button
                  type="button"
                  onClick={() => handleSelectMutePreset('off')}
                  className="font-bold underline shrink-0 hover:text-ink"
                >
                  Bật lại
                </button>
              </div>
            )}

            {(hasItems || unreadCount > 0) && (
              <div className="flex items-center justify-between gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  disabled={unreadCount === 0 || markAllReadMutation.isPending}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-ink hover:text-primary disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  <CheckCheck className="h-4 w-4 stroke-[1.75]" />
                  <span>Đánh dấu tất cả đã đọc</span>
                </button>

                <button
                  type="button"
                  onClick={() => setClearModalOpen(true)}
                  disabled={!hasItems || deleteAllMutation.isPending}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-muted hover:text-danger-strong disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5 stroke-[1.75]" />
                  <span>Xóa tất cả</span>
                </button>
              </div>
            )}
          </div>

          {/* Content */}
          <div className="max-h-96 overflow-y-auto custom-scrollbar divide-y divide-hairline">
            {isLoading && (
              <div className="p-4 space-y-3">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="space-y-1.5">
                    <Skeleton className="h-3.5 w-1/2" />
                    <Skeleton className="h-3 w-full" />
                  </div>
                ))}
              </div>
            )}

            {!isLoading && isError && (
              <ErrorState
                compact
                error={error}
                onRetry={() => void refetch()}
              />
            )}

            {!isLoading && !isError && items.length === 0 && (
              <div className="p-8 text-center text-sm text-muted">
                Bạn chưa có thông báo nào.
              </div>
            )}

            {!isLoading &&
              !isError &&
              items.map((item) => (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleItemClick(item)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      handleItemClick(item);
                    }
                  }}
                  className={`group w-full text-left px-4 py-3.5 hover:bg-surface-low transition-colors flex items-start gap-2.5 cursor-pointer focus:outline-hidden focus-visible:bg-surface-low ${
                    !item.isRead ? 'bg-primary-container/25' : 'bg-surface'
                  }`}
                >
                  <span
                    className={`mt-1.5 h-2 w-2 rounded-full shrink-0 ${
                      !item.isRead ? 'bg-danger' : 'bg-transparent'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <StatusBadge domain="notification" status={item.type} />
                      <span className="text-xs text-muted shrink-0">
                        {formatRelativeNotificationTime(item.createdAt)}
                      </span>
                    </div>
                    <p
                      className={`text-sm truncate ${
                        !item.isRead
                          ? 'font-bold text-ink'
                          : 'font-medium text-ink/80'
                      }`}
                    >
                      {item.title ?? 'Thông báo'}
                    </p>
                    <p className="text-xs sm:text-sm text-muted line-clamp-2">
                      {item.message ?? ''}
                    </p>
                  </div>

                  {/* Per-item quick actions */}
                  <div className="flex flex-col items-center gap-1 shrink-0 pt-0.5">
                    {!item.isRead && (
                      <button
                        type="button"
                        onClick={(e) => handleMarkOneRead(e, item)}
                        title="Đánh dấu đã đọc"
                        aria-label="Đánh dấu đã đọc"
                        className="p-1.5 rounded-lg text-muted hover:text-emerald-strong hover:bg-emerald-soft transition-colors"
                      >
                        <Check className="h-3.5 w-3.5 stroke-[2]" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => handleDeleteOne(e, item.id)}
                      title="Xóa thông báo"
                      aria-label="Xóa thông báo"
                      className="p-1.5 rounded-lg text-muted hover:text-danger-strong hover:bg-danger-soft transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5 stroke-[1.75]" />
                    </button>
                  </div>
                </div>
              ))}
          </div>

          {/* Footer */}
          <div className="border-t border-hairline bg-surface-low px-4 py-3 text-center">
            <Link
              to="/notifications"
              onClick={() => setIsOpen(false)}
              className="block w-full text-sm font-bold text-primary hover:underline transition-colors"
            >
              Xem tất cả thông báo
            </Link>
          </div>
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
