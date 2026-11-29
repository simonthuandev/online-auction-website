import React from 'react';
import { useNavigate } from 'react-router-dom';
import type { Notification } from '@/contracts/api.generated';
import { useMarkRead } from '../hooks/useNotifications';
import {
  getNotificationTarget,
  getNotificationTypeMeta,
} from '../utils/notificationHelpers';
import { Bell, X } from 'lucide-react';

export interface NotificationToastItem {
  id: string;
  notification: Notification;
}

export interface NotificationToastContainerProps {
  toasts: NotificationToastItem[];
  onDismiss: (id: string) => void;
}

export const NotificationToastContainer: React.FC<
  NotificationToastContainerProps
> = ({ toasts, onDismiss }) => {
  const navigate = useNavigate();
  const markReadMutation = useMarkRead();

  if (toasts.length === 0) return null;

  const handleToastClick = (item: NotificationToastItem) => {
    const { notification } = item;
    onDismiss(item.id);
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
    <div
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2.5 w-full max-w-sm pointer-events-none px-4 sm:px-0"
      aria-live="polite"
      aria-label="Thông báo mới"
    >
      {toasts.map((item) => {
        const { notification } = item;
        const typeMeta = getNotificationTypeMeta(notification.type);

        return (
          <div
            key={item.id}
            role="status"
            className="pointer-events-auto bg-white border border-slate-200 rounded-2xl shadow-lg p-4 flex items-start gap-3 transition-all hover:border-indigo-300"
          >
            <button
              type="button"
              onClick={() => handleToastClick(item)}
              className="flex-1 min-w-0 text-left flex items-start gap-3 focus:outline-hidden"
            >
              <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600 shrink-0 mt-0.5">
                <Bell className="h-4 w-4" />
              </div>

              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${typeMeta.badgeClass}`}
                  >
                    {typeMeta.label}
                  </span>
                </div>
                <p className="text-xs sm:text-sm font-bold text-slate-900 line-clamp-1">
                  {notification.title}
                </p>
                <p className="text-xs text-slate-600 line-clamp-2">
                  {notification.message}
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onDismiss(item.id)}
              aria-label="Đóng thông báo"
              className="p-1 text-slate-400 hover:text-slate-600 rounded-lg transition shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};

