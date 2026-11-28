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
  getNotificationTypeMeta,
} from '../utils/notificationHelpers';
import { AlertCircle, Bell, RefreshCw } from 'lucide-react';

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
        className="relative p-2 text-gray-600 hover:text-indigo-600 hover:bg-gray-100 rounded-full transition"
        aria-label="Thông báo"
        title="Đăng nhập để xem thông báo"
      >
        <Bell className="h-5 w-5" />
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
        className="relative p-2 text-gray-600 hover:text-indigo-600 hover:bg-gray-100 rounded-full transition focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
      >
        <Bell className="h-5 w-5" />
        {badgeText && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-red-500 text-white text-[10px] font-bold leading-none shadow-xs">
            {badgeText}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl border border-slate-200 shadow-xl z-50 overflow-hidden"
          role="region"
          aria-label="Danh sách thông báo mới nhất"
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-slate-50/70">
            <span className="text-sm font-bold text-slate-900">
              Thông báo {unreadCount > 0 ? `(${unreadCount} chưa đọc)` : ''}
            </span>
            <Link
              to="/notifications"
              onClick={() => setIsOpen(false)}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 hover:underline"
            >
              Xem tất cả
            </Link>
          </div>

          {/* Content */}
          <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
            {isLoading && (
              <div className="p-4 space-y-3 animate-pulse">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="space-y-1.5">
                    <div className="h-3.5 bg-slate-200 rounded w-1/2" />
                    <div className="h-3 bg-slate-200 rounded w-full" />
                  </div>
                ))}
              </div>
            )}

            {!isLoading && isError && (
              <div className="p-6 text-center space-y-2">
                <AlertCircle className="h-6 w-6 text-red-500 mx-auto" />
                <p className="text-xs text-slate-600">
                  Không thể tải thông báo.
                </p>
                <button
                  type="button"
                  onClick={() => void refetch()}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                >
                  <RefreshCw className="h-3 w-3" />
                  Thử lại
                </button>
              </div>
            )}

            {!isLoading && !isError && items.length === 0 && (
              <div className="p-8 text-center text-xs text-slate-500">
                Bạn chưa có thông báo nào.
              </div>
            )}

            {!isLoading &&
              !isError &&
              items.map((item) => {
                const typeMeta = getNotificationTypeMeta(item.type);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleItemClick(item)}
                    className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition flex items-start gap-2.5 focus:outline-hidden focus:bg-indigo-50/50 ${
                      !item.isRead ? 'bg-indigo-50/35' : 'bg-white'
                    }`}
                  >
                    <span
                      className={`mt-1.5 h-2 w-2 rounded-full shrink-0 ${
                        !item.isRead ? 'bg-indigo-600' : 'bg-transparent'
                      }`}
                    />
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${typeMeta.badgeClass}`}
                        >
                          {typeMeta.label}
                        </span>
                        <span className="text-[11px] text-slate-400 shrink-0">
                          {formatRelativeNotificationTime(item.createdAt)}
                        </span>
                      </div>
                      <p
                        className={`text-xs truncate ${
                          !item.isRead
                            ? 'font-bold text-slate-900'
                            : 'font-medium text-slate-700'
                        }`}
                      >
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-500 line-clamp-2">
                        {item.message}
                      </p>
                    </div>
                  </button>
                );
              })}
          </div>

          {/* Footer */}
          <div className="border-t border-slate-100 bg-slate-50/60 px-4 py-2.5 text-center">
            <Link
              to="/notifications"
              onClick={() => setIsOpen(false)}
              className="block w-full text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Xem tất cả thông báo
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};

