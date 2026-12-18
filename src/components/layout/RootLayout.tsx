import React, { useCallback } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Bell, X } from 'lucide-react';
import { useAppSelector } from '@/store';
import type { Notification } from '@/contracts/api.generated';
import { useNotificationSocket } from '@/features/notifications/hooks/useNotificationSocket';
import { useMarkRead } from '@/features/notifications/hooks/useNotifications';
import { getNotificationTarget } from '@/features/notifications/utils/notificationHelpers';
import { isNotificationToastMuted } from '@/features/notifications/utils/notificationMute';
import { AppToaster, ErrorBoundary, StatusBadge } from '@/components/common';

/**
 * Root wrapper mounted inside RouterProvider.
 * Keeps notification socket and Sonner toaster active across MainLayout, AuthLayout, and AdminLayout.
 */
export const RootLayout: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAppSelector((state) => state.auth);
  const markReadMutation = useMarkRead();

  const handleNewNotification = useCallback(
    (notification: Notification) => {
      if (isNotificationToastMuted()) {
        return;
      }

      toast.custom(
        (toastId) => {
          const handleOpen = () => {
            toast.dismiss(toastId);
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
              role="status"
              className="w-full max-w-sm bg-surface border border-hairline rounded-lg p-3.5 flex items-start gap-3"
            >
              <button
                type="button"
                onClick={handleOpen}
                className="flex-1 min-w-0 text-left flex items-start gap-2.5 focus:outline-hidden"
              >
                <div className="p-2 rounded-lg bg-stone border border-hairline text-ink shrink-0 mt-0.5">
                  <Bell className="w-4 h-4 stroke-[1.5]" />
                </div>
                <div className="min-w-0 space-y-1">
                  <StatusBadge domain="notification" status={notification.type} />
                  <p className="text-xs sm:text-sm font-semibold text-ink line-clamp-1">
                    {notification.title || 'Thông báo mới'}
                  </p>
                  <p className="text-xs text-muted line-clamp-2">
                    {notification.message || ''}
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => toast.dismiss(toastId)}
                aria-label="Đóng thông báo"
                className="p-1 text-muted hover:text-ink rounded transition-colors shrink-0"
              >
                <X className="w-4 h-4 stroke-[1.5]" />
              </button>
            </div>
          );
        },
        { duration: 6000 }
      );
    },
    [markReadMutation, navigate]
  );

  useNotificationSocket({
    enabled: isAuthenticated,
    onNewNotification: handleNewNotification,
  });

  return (
    <ErrorBoundary>
      <Outlet />
      <AppToaster />
    </ErrorBoundary>
  );
};

export default RootLayout;
