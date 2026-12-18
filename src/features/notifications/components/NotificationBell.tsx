import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppSelector } from '@/store';
import type { Notification } from '@/contracts/api.generated';
import {
  useMarkRead,
  useNotifications,
  useUnreadCount,
} from '../hooks/useNotifications';
import {
  formatRelativeNotificationTime,
  formatUnreadBadge,
  getNotificationTarget,
} from '../utils/notificationHelpers';
import { ErrorState, Skeleton, StatusBadge } from '@/components/common';
import { Bell } from 'lucide-react';

export const NotificationBell: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAppSelector((state) => state.auth);
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const { data: unreadCount = 0 } = useUnreadCount(isAuthenticated);
  const {
    data: notifPage,
    isLoading,
    isError,
    error,
    refetch,
  } = useNotifications({ page: 1, pageSize: 8 }, isAuthenticated && isOpen);
  const markReadMutation = useMarkRead();

  // Close dropdown on outside click or Escape key
  useEffect(() => {
    if (!isOpen) return;

    const handleMouseDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  if (!isAuthenticated) {
    return (
      <Link
        to="/login?redirect=%2Fnotifications"
        className="relative p-2 text-ink hover:text-vermilion hover:bg-canvas rounded-md transition-colors"
        aria-label="Thông báo"
        title="Đăng nhập để xem thông báo"
      >
        <Bell className="h-5 w-5 stroke-[1.5]" />
      </Link>
    );
  }

  const badgeText = formatUnreadBadge(unreadCount);
  const items = notifPage?.items ?? [];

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

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="true"
        aria-label={`Thông báo (${unreadCount} chưa đọc)`}
        className="relative p-2 text-ink hover:text-vermilion hover:bg-canvas rounded-md transition-colors focus:outline-hidden"
      >
        <Bell className="h-5 w-5 stroke-[1.5]" />
        {badgeText && (
          <span className="num absolute top-0.5 right-0 min-w-[16px] h-4 px-1 flex items-center justify-center rounded-full bg-vermilion text-white text-[11px] font-bold leading-none">
            {badgeText}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          className="absolute right-0 mt-2 w-80 sm:w-96 bg-surface rounded-lg border border-hairline z-50 overflow-hidden"
          role="region"
          aria-label="Danh sách thông báo mới nhất"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-hairline bg-stone/60">
            <span className="text-sm font-semibold text-ink">
              Thông báo{' '}
              {unreadCount > 0 ? (
                <span className="num text-xs text-muted">
                  ({unreadCount} chưa đọc)
                </span>
              ) : null}
            </span>
            <Link
              to="/notifications"
              onClick={() => setIsOpen(false)}
              className="text-xs font-semibold text-vermilion hover:underline"
            >
              Xem tất cả
            </Link>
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
              <div className="p-8 text-center text-xs text-muted">
                Bạn chưa có thông báo nào.
              </div>
            )}

            {!isLoading &&
              !isError &&
              items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleItemClick(item)}
                  className={`w-full text-left px-4 py-3 hover:bg-canvas transition-colors flex items-start gap-2.5 focus:outline-hidden ${
                    !item.isRead ? 'bg-vermilion/[0.03]' : 'bg-surface'
                  }`}
                >
                  <span
                    className={`mt-1.5 h-2 w-2 rounded-full shrink-0 ${
                      !item.isRead ? 'bg-vermilion' : 'bg-transparent'
                    }`}
                    aria-hidden="true"
                  />
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <StatusBadge domain="notification" status={item.type} />
                      <span className="text-[11px] text-muted shrink-0">
                        {formatRelativeNotificationTime(item.createdAt)}
                      </span>
                    </div>
                    <p
                      className={`text-xs truncate ${
                        !item.isRead
                          ? 'font-semibold text-ink'
                          : 'font-medium text-ink/80'
                      }`}
                    >
                      {item.title ?? 'Thông báo'}
                    </p>
                    <p className="text-xs text-muted line-clamp-2">
                      {item.message ?? ''}
                    </p>
                  </div>
                </button>
              ))}
          </div>

          {/* Footer */}
          <div className="border-t border-hairline bg-stone/40 px-4 py-2.5 text-center">
            <Link
              to="/notifications"
              onClick={() => setIsOpen(false)}
              className="block w-full text-xs font-semibold text-ink hover:text-vermilion transition-colors"
            >
              Xem tất cả thông báo
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};

