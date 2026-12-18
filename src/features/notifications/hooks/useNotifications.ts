import {
  useMutation,
  useQuery,
  useQueryClient,
  keepPreviousData,
} from '@tanstack/react-query';
import {
  notificationApi,
  type NotificationListParams,
} from '../../../api/notification.api.ts';
import type { Notification, NotificationPage } from '../../../contracts/api.generated.ts';
import { getOrderErrorStatusCode } from '../../orders/utils/orderHelpers.ts';

export const NOTIFICATION_QUERY_KEYS = {
  all: ['notifications'] as const,
  list: (params?: NotificationListParams) =>
    ['notifications', 'list', params] as const,
  unreadCount: ['notifications', 'unreadCount'] as const,
};

/**
 * Fetches paginated notifications for the authenticated user.
 */
export function useNotifications(
  filters: NotificationListParams,
  enabled = true
) {
  return useQuery<NotificationPage, Error>({
    queryKey: NOTIFICATION_QUERY_KEYS.list(filters),
    queryFn: () => notificationApi.getNotifications(filters),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 1000 * 30,
    refetchOnWindowFocus: true,
  });
}

/**
 * Fetches unread count using pageSize=1 and reading total from NotificationPage.
 */
export function useUnreadCount(enabled = true) {
  return useQuery<number, Error>({
    queryKey: NOTIFICATION_QUERY_KEYS.unreadCount,
    queryFn: () => notificationApi.getUnreadCount(),
    enabled,
    staleTime: 1000 * 30,
    refetchOnWindowFocus: true,
  });
}

interface MarkReadContext {
  previousLists: Array<[readonly unknown[], NotificationPage | undefined]>;
  previousUnreadCount: number | undefined;
}

/**
 * Marks a notification as read with optimistic update & rollback on failure.
 * Handles 404 by removing the stale notification from lists and resyncing unreadCount.
 */
export function useMarkRead() {
  const queryClient = useQueryClient();

  return useMutation<Notification, Error, string, MarkReadContext>({
    mutationFn: (id) => notificationApi.markNotificationRead(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: NOTIFICATION_QUERY_KEYS.all });

      const previousLists = queryClient.getQueriesData<NotificationPage>({
        queryKey: ['notifications', 'list'],
      });
      const previousUnreadCount = queryClient.getQueryData<number>(
        NOTIFICATION_QUERY_KEYS.unreadCount
      );

      let wasUnreadInAnyCache = false;

      for (const [queryKey, pageData] of previousLists) {
        if (!pageData?.items) continue;
        const target = pageData.items.find((n) => n.id === id);
        if (target && !target.isRead) {
          wasUnreadInAnyCache = true;
        }
        if (target) {
          const params = queryKey[2] as NotificationListParams | undefined;
          if (params?.status === 'UNREAD') {
            queryClient.setQueryData<NotificationPage>(queryKey, {
              ...pageData,
              items: pageData.items.filter((n) => n.id !== id),
              total: Math.max(0, pageData.total - 1),
            });
          } else {
            queryClient.setQueryData<NotificationPage>(queryKey, {
              ...pageData,
              items: pageData.items.map((n) =>
                n.id === id ? { ...n, isRead: true } : n
              ),
            });
          }
        }
      }

      if (wasUnreadInAnyCache && typeof previousUnreadCount === 'number') {
        queryClient.setQueryData<number>(
          NOTIFICATION_QUERY_KEYS.unreadCount,
          Math.max(0, previousUnreadCount - 1)
        );
      }

      return { previousLists, previousUnreadCount };
    },
    onError: (error, id, context) => {
      const status = getOrderErrorStatusCode(error);
      if (status === 404) {
        // Notification does not exist or no longer belongs to user -> remove from lists and sync badge
        if (context?.previousLists) {
          for (const [queryKey, pageData] of context.previousLists) {
            if (!pageData?.items) continue;
            queryClient.setQueryData<NotificationPage>(queryKey, {
              ...pageData,
              items: pageData.items.filter((n) => n.id !== id),
              total: Math.max(0, pageData.total - 1),
            });
          }
        }
        void queryClient.invalidateQueries({
          queryKey: NOTIFICATION_QUERY_KEYS.unreadCount,
        });
        return;
      }

      // Rollback optimistic update on error
      if (context?.previousLists) {
        for (const [queryKey, pageData] of context.previousLists) {
          queryClient.setQueryData(queryKey, pageData);
        }
      }
      if (context?.previousUnreadCount !== undefined) {
        queryClient.setQueryData(
          NOTIFICATION_QUERY_KEYS.unreadCount,
          context.previousUnreadCount
        );
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: NOTIFICATION_QUERY_KEYS.all,
      });
    },
  });
}

/**
 * Marks all unread notifications as read with optimistic update & rollback.
 */
export function useMarkAllRead() {
  const queryClient = useQueryClient();

  return useMutation<{ updatedCount: number }, Error, void, MarkReadContext>({
    mutationFn: () => notificationApi.markAllNotificationsRead(),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: NOTIFICATION_QUERY_KEYS.all });

      const previousLists = queryClient.getQueriesData<NotificationPage>({
        queryKey: ['notifications', 'list'],
      });
      const previousUnreadCount = queryClient.getQueryData<number>(
        NOTIFICATION_QUERY_KEYS.unreadCount
      );

      for (const [queryKey, pageData] of previousLists) {
        if (!pageData?.items) continue;
        const params = queryKey[2] as NotificationListParams | undefined;
        if (params?.status === 'UNREAD') {
          queryClient.setQueryData<NotificationPage>(queryKey, {
            ...pageData,
            items: [],
            total: 0,
          });
        } else {
          queryClient.setQueryData<NotificationPage>(queryKey, {
            ...pageData,
            items: pageData.items.map((n) => ({ ...n, isRead: true })),
          });
        }
      }

      queryClient.setQueryData<number>(NOTIFICATION_QUERY_KEYS.unreadCount, 0);

      return { previousLists, previousUnreadCount };
    },
    onError: (_error, _vars, context) => {
      if (context?.previousLists) {
        for (const [queryKey, pageData] of context.previousLists) {
          queryClient.setQueryData(queryKey, pageData);
        }
      }
      if (context?.previousUnreadCount !== undefined) {
        queryClient.setQueryData(
          NOTIFICATION_QUERY_KEYS.unreadCount,
          context.previousUnreadCount
        );
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: NOTIFICATION_QUERY_KEYS.all,
      });
    },
  });
}

/**
 * Deletes a single notification with optimistic cache removal & rollback.
 */
export function useDeleteNotification() {
  const queryClient = useQueryClient();

  return useMutation<{ deleted: boolean }, Error, string, MarkReadContext>({
    mutationFn: (id) => notificationApi.deleteNotification(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: NOTIFICATION_QUERY_KEYS.all });

      const previousLists = queryClient.getQueriesData<NotificationPage>({
        queryKey: ['notifications', 'list'],
      });
      const previousUnreadCount = queryClient.getQueryData<number>(
        NOTIFICATION_QUERY_KEYS.unreadCount
      );

      let wasUnreadInAnyCache = false;

      for (const [queryKey, pageData] of previousLists) {
        if (!pageData?.items) continue;
        const target = pageData.items.find((n) => n.id === id);
        if (target && !target.isRead) {
          wasUnreadInAnyCache = true;
        }
        if (target) {
          queryClient.setQueryData<NotificationPage>(queryKey, {
            ...pageData,
            items: pageData.items.filter((n) => n.id !== id),
            total: Math.max(0, pageData.total - 1),
          });
        }
      }

      if (wasUnreadInAnyCache && typeof previousUnreadCount === 'number') {
        queryClient.setQueryData<number>(
          NOTIFICATION_QUERY_KEYS.unreadCount,
          Math.max(0, previousUnreadCount - 1)
        );
      }

      return { previousLists, previousUnreadCount };
    },
    onError: (error, _id, context) => {
      if (getOrderErrorStatusCode(error) === 404) {
        return;
      }
      if (context?.previousLists) {
        for (const [queryKey, pageData] of context.previousLists) {
          queryClient.setQueryData(queryKey, pageData);
        }
      }
      if (context?.previousUnreadCount !== undefined) {
        queryClient.setQueryData(
          NOTIFICATION_QUERY_KEYS.unreadCount,
          context.previousUnreadCount
        );
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: NOTIFICATION_QUERY_KEYS.all,
      });
    },
  });
}

/**
 * Deletes all notifications of the user with optimistic clear & rollback.
 */
export function useDeleteAllNotifications() {
  const queryClient = useQueryClient();

  return useMutation<{ deletedCount: number }, Error, void, MarkReadContext>({
    mutationFn: () => notificationApi.deleteAllNotifications(),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: NOTIFICATION_QUERY_KEYS.all });

      const previousLists = queryClient.getQueriesData<NotificationPage>({
        queryKey: ['notifications', 'list'],
      });
      const previousUnreadCount = queryClient.getQueryData<number>(
        NOTIFICATION_QUERY_KEYS.unreadCount
      );

      for (const [queryKey, pageData] of previousLists) {
        if (!pageData) continue;
        queryClient.setQueryData<NotificationPage>(queryKey, {
          ...pageData,
          items: [],
          total: 0,
        });
      }

      queryClient.setQueryData<number>(NOTIFICATION_QUERY_KEYS.unreadCount, 0);

      return { previousLists, previousUnreadCount };
    },
    onError: (_error, _vars, context) => {
      if (context?.previousLists) {
        for (const [queryKey, pageData] of context.previousLists) {
          queryClient.setQueryData(queryKey, pageData);
        }
      }
      if (context?.previousUnreadCount !== undefined) {
        queryClient.setQueryData(
          NOTIFICATION_QUERY_KEYS.unreadCount,
          context.previousUnreadCount
        );
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({
        queryKey: NOTIFICATION_QUERY_KEYS.all,
      });
    },
  });
}

