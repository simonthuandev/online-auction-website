import { useEffect, useRef } from 'react';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { getNotifSocket } from '../../../lib/socket.ts';
import type { NotificationListParams } from '../../../api/notification.api.ts';
import type { Notification, NotificationPage } from '../../../contracts/api.generated.ts';
import { NOTIFICATION_QUERY_KEYS } from './useNotifications.ts';
import { refreshSessionRole } from '../../auth/services/refreshSessionRole.ts';
import {
  isValidEntityId,
  parseIncomingNotification,
  prependNotificationUnique,
  shouldPrependToFilter,
} from '../utils/notificationHelpers.ts';

const MAX_SEEN_IDS = 200;

/**
 * Pure cache-update helper for incoming notification:new events.
 * - Dedupes by notification.id
 * - Increments unreadCount when notification is unread
 * - Prepends to cached page=1 lists only when filterStatus is undefined or 'UNREAD' (never 'READ')
 */
export function applyIncomingNotificationToCache(
  queryClient: QueryClient,
  incoming: Notification,
  seenIds: Set<string>
): boolean {
  if (seenIds.has(incoming.id)) {
    return false;
  }

  seenIds.add(incoming.id);
  if (seenIds.size > MAX_SEEN_IDS) {
    const oldest = seenIds.values().next().value;
    if (oldest) seenIds.delete(oldest);
  }

  // Update unreadCount badge cache
  if (!incoming.isRead) {
    queryClient.setQueryData<number>(
      NOTIFICATION_QUERY_KEYS.unreadCount,
      (prev) => (typeof prev === 'number' ? prev + 1 : 1)
    );
  }

  // Update cached notification lists matching page=1 and filter != 'READ'
  const cachedLists = queryClient.getQueriesData<NotificationPage>({
    queryKey: ['notifications', 'list'],
  });

  for (const [queryKey, pageData] of cachedLists) {
    if (!pageData?.items) continue;
    const params = queryKey[2] as NotificationListParams | undefined;
    const page = params?.page ?? 1;

    if (page !== 1 || !shouldPrependToFilter(params?.status)) {
      continue;
    }

    const { items, added } = prependNotificationUnique(pageData.items, incoming);
    if (added) {
      queryClient.setQueryData<NotificationPage>(queryKey, {
        ...pageData,
        items,
        total: pageData.total + 1,
      });
    }
  }

  // Keep order/payment/auction caches fresh when order- or auction-level notifications arrive
  if (incoming.type === 'PAYMENT_SUCCESS') {
    void queryClient.invalidateQueries({ queryKey: ['orders'] });
    const rawOrderId =
      incoming.metadata && typeof incoming.metadata === 'object'
        ? (incoming.metadata as Record<string, unknown>).orderId
        : undefined;
    if (isValidEntityId(rawOrderId)) {
      const orderId = rawOrderId.trim();
      void queryClient.invalidateQueries({
        queryKey: ['orders', 'detail', orderId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['payments', 'order', orderId],
      });
    }
  } else if (
    incoming.type === 'AUCTION_WON' ||
    incoming.type === 'AUCTION_ENDED'
  ) {
    void queryClient.invalidateQueries({ queryKey: ['orders'] });
    void queryClient.invalidateQueries({ queryKey: ['auctions'] });
    void queryClient.invalidateQueries({ queryKey: ['deposits'] });
  } else if (incoming.type === 'ORDER_COMPLETED') {
    void queryClient.invalidateQueries({ queryKey: ['orders'] });
  } else if (
    incoming.type === 'DEPOSIT_HELD' ||
    incoming.type === 'DEPOSIT_REFUNDED' ||
    incoming.type === 'DEPOSIT_FORFEITED'
  ) {
    void queryClient.invalidateQueries({ queryKey: ['deposits'] });
    const rawAuctionId =
      incoming.metadata && typeof incoming.metadata === 'object'
        ? (incoming.metadata as Record<string, unknown>).auctionId
        : undefined;
    if (isValidEntityId(rawAuctionId)) {
      void queryClient.invalidateQueries({
        queryKey: ['auctions', 'detail', rawAuctionId.trim(), 'deposit-status'],
      });
    }
  } else if (incoming.type === 'SELLER_APPLICATION_UPDATE') {
    void queryClient.invalidateQueries({
      queryKey: ['seller-applications', 'me'],
    });
    const appStatus = (incoming.metadata as { status?: unknown } | undefined)
      ?.status;
    if (appStatus === 'APPROVED') {
      void refreshSessionRole(true);
    }
  } else if (incoming.type === 'FRAUD_ALERT') {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'fraud'] });
  }

  return true;
}

export interface UseNotificationSocketOptions {
  enabled: boolean;
  onNewNotification?: (notification: Notification) => void;
}

/**
 * Mounts once in MainLayout when authenticated.
 * Uses the existing notifSocket singleton (does NOT create a parallel socket or emit join events).
 * Cleans up exact listener references on unmount/logout to avoid duplicates in StrictMode.
 */
export function useNotificationSocket({
  enabled,
  onNewNotification,
}: UseNotificationSocketOptions): void {
  const queryClient = useQueryClient();
  const seenIdsRef = useRef<Set<string>>(new Set());
  const onNewRef = useRef(onNewNotification);

  useEffect(() => {
    onNewRef.current = onNewNotification;
  }, [onNewNotification]);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const socket = getNotifSocket();
    if (!socket.connected) {
      socket.connect();
    }

    const handleNewNotification = (rawPayload: unknown) => {
      const parsed = parseIncomingNotification(rawPayload);
      if (!parsed) {
        console.warn('Ignored malformed notification:new payload');
        return;
      }

      const accepted = applyIncomingNotificationToCache(
        queryClient,
        parsed,
        seenIdsRef.current
      );
      if (accepted) {
        onNewRef.current?.(parsed);
      }
    };

    const handleReconnect = () => {
      void queryClient.invalidateQueries({
        queryKey: NOTIFICATION_QUERY_KEYS.all,
      });
    };

    socket.on('notification:new', handleNewNotification);
    socket.io.on('reconnect', handleReconnect);

    return () => {
      socket.off('notification:new', handleNewNotification);
      socket.io.off('reconnect', handleReconnect);
    };
  }, [enabled, queryClient]);
}

