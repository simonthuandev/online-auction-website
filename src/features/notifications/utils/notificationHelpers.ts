import type {
  Notification,
  NotificationFilterStatus,
  NotificationType,
} from '../../../contracts/api.generated.ts';
import { formatLocalTime } from '../../../lib/time.ts';

export const DEFAULT_NOTIFICATION_PAGE_SIZE = 20;
export const NOTIFICATION_FILTER_STATUSES = ['UNREAD', 'READ'] as const;

export interface ParsedNotificationFilters {
  page: number;
  pageSize: number;
  status?: NotificationFilterStatus;
}

/**
 * Parses and sanitizes notification list filters from URLSearchParams.
 */
export function parseNotificationFilters(
  searchParams: URLSearchParams
): ParsedNotificationFilters {
  const rawPage = searchParams.get('page');
  const parsedPage = rawPage ? parseInt(rawPage, 10) : 1;
  const page = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;

  const rawPageSize = searchParams.get('pageSize');
  const parsedPageSize = rawPageSize
    ? parseInt(rawPageSize, 10)
    : DEFAULT_NOTIFICATION_PAGE_SIZE;
  const pageSize =
    Number.isFinite(parsedPageSize) &&
    parsedPageSize >= 1 &&
    parsedPageSize <= 100
      ? parsedPageSize
      : DEFAULT_NOTIFICATION_PAGE_SIZE;

  const rawStatus = searchParams.get('status')?.trim().toUpperCase();
  const status =
    rawStatus &&
    (NOTIFICATION_FILTER_STATUSES as readonly string[]).includes(rawStatus)
      ? (rawStatus as NotificationFilterStatus)
      : undefined;

  return {
    page,
    pageSize,
    status,
  };
}

/**
 * Builds clean URLSearchParams from normalized notification filters.
 */
export function buildNotificationSearchParams(
  filters: ParsedNotificationFilters
): URLSearchParams {
  const next = new URLSearchParams();
  if (filters.status) {
    next.set('status', filters.status);
  }
  if (filters.page > 1) {
    next.set('page', String(filters.page));
  }
  if (filters.pageSize !== DEFAULT_NOTIFICATION_PAGE_SIZE) {
    next.set('pageSize', String(filters.pageSize));
  }
  return next;
}

/**
 * Formats unread notification badge up to "99+".
 * Returns null when count <= 0.
 */
export function formatUnreadBadge(count: number): string | null {
  if (!Number.isFinite(count) || count <= 0) return null;
  if (count > 99) return '99+';
  return String(Math.floor(count));
}

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{4,128}$/;

export function isValidEntityId(value: unknown): value is string {
  return typeof value === 'string' && SAFE_ID_REGEX.test(value.trim());
}

/**
 * Resolves safe internal navigation path from notification type & metadata.
 * Returns null when metadata/id is missing, invalid, or type is unknown.
 */
export function getNotificationTarget(
  type: NotificationType | string,
  metadata: unknown
): string | null {
  if (!metadata || typeof metadata !== 'object') return null;
  const meta = metadata as Record<string, unknown>;

  switch (type) {
    case 'OUTBID':
    case 'AUCTION_WON':
    case 'AUCTION_ENDED':
    case 'DEPOSIT_HELD':
    case 'DEPOSIT_REFUNDED':
    case 'DEPOSIT_FORFEITED': {
      const auctionId = meta.auctionId;
      if (isValidEntityId(auctionId)) {
        return `/auctions/${encodeURIComponent(auctionId.trim())}`;
      }
      return null;
    }
    case 'PAYMENT_SUCCESS':
    case 'ORDER_COMPLETED': {
      const orderId = meta.orderId;
      if (isValidEntityId(orderId)) {
        return `/orders/${encodeURIComponent(orderId.trim())}`;
      }
      return null;
    }
    case 'SELLER_APPLICATION_UPDATE': {
      const appStatus =
        typeof meta.status === 'string' ? meta.status.toUpperCase() : '';
      if (appStatus === 'PENDING') {
        return '/admin/seller-applications';
      }
      return '/become-seller';
    }
    case 'FRAUD_ALERT': {
      const caseId = meta.caseId;
      if (isValidEntityId(caseId)) {
        return `/admin/fraud?caseId=${encodeURIComponent(caseId.trim())}`;
      }
      return '/admin/fraud';
    }
    default:
      return null;
  }
}

/**
 * Validates incoming socket notification:new payload without throwing.
 * Returns normalized Notification or null if malformed.
 */
export function parseIncomingNotification(payload: unknown): Notification | null {
  if (!payload || typeof payload !== 'object') return null;
  const obj = payload as Record<string, unknown>;

  if (
    typeof obj.id !== 'string' ||
    !obj.id.trim() ||
    typeof obj.title !== 'string' ||
    typeof obj.message !== 'string' ||
    typeof obj.type !== 'string'
  ) {
    return null;
  }

  return {
    id: obj.id,
    userId: typeof obj.userId === 'string' ? obj.userId : '',
    title: obj.title,
    message: obj.message,
    type: obj.type as NotificationType,
    isRead: Boolean(obj.isRead),
    metadata:
      obj.metadata && typeof obj.metadata === 'object'
        ? (obj.metadata as Record<string, unknown>)
        : {},
    createdAt:
      typeof obj.createdAt === 'string'
        ? obj.createdAt
        : new Date().toISOString(),
  };
}

/**
 * Determines whether a new incoming notification should be prepended to a cached list.
 * Prepends for "All" (undefined) and "UNREAD"; never prepends to "READ".
 */
export function shouldPrependToFilter(
  filterStatus?: NotificationFilterStatus
): boolean {
  return filterStatus !== 'READ';
}

/**
 * Prepends notification to list if its ID is not already present (dedupe).
 */
export function prependNotificationUnique(
  items: Notification[],
  incoming: Notification
): { items: Notification[]; added: boolean } {
  if (items.some((item) => item.id === incoming.id)) {
    return { items, added: false };
  }
  return {
    items: [incoming, ...items],
    added: true,
  };
}

export interface NotificationTypeMeta {
  label: string;
  badgeClass: string;
}

export const NOTIFICATION_TYPE_CONFIG: Record<string, NotificationTypeMeta> = {
  OUTBID: {
    label: 'Bị vượt giá',
    badgeClass: 'bg-amber/10 text-amber border-amber/20',
  },
  AUCTION_WON: {
    label: 'Thắng đấu giá',
    badgeClass: 'bg-emerald/10 text-emerald border-emerald/20',
  },
  AUCTION_ENDED: {
    label: 'Phiên kết thúc',
    badgeClass: 'bg-stone text-ink border-hairline',
  },
  PAYMENT_SUCCESS: {
    label: 'Thanh toán thành công',
    badgeClass: 'bg-emerald/10 text-emerald border-emerald/20',
  },
  ORDER_COMPLETED: {
    label: 'Đơn hàng hoàn tất',
    badgeClass: 'bg-emerald/10 text-emerald border-emerald/20',
  },
  SELLER_APPLICATION_UPDATE: {
    label: 'Hồ sơ người bán',
    badgeClass: 'bg-primary/10 text-primary border-primary/20',
  },
  DEPOSIT_HELD: {
    label: 'Đã giữ tiền cọc',
    badgeClass: 'bg-primary/10 text-primary border-primary/20',
  },
  DEPOSIT_REFUNDED: {
    label: 'Hoàn tiền cọc',
    badgeClass: 'bg-stone text-ink border-hairline',
  },
  DEPOSIT_FORFEITED: {
    label: 'Tịch thu tiền cọc',
    badgeClass: 'bg-vermilion/10 text-vermilion border-vermilion/20',
  },
  FRAUD_ALERT: {
    label: 'Cảnh báo gian lận',
    badgeClass: 'bg-vermilion/10 text-vermilion border-vermilion/20',
  },
};

export function getNotificationTypeMeta(
  type: NotificationType | string
): NotificationTypeMeta {
  return (
    NOTIFICATION_TYPE_CONFIG[type] ?? {
      label: type || 'Thông báo',
      badgeClass: 'bg-stone text-muted border-hairline',
    }
  );
}

/**
 * Formats ISO UTC date into user-friendly relative time in Vietnamese,
 * falling back to formatted local time for older notifications.
 */
export function formatRelativeNotificationTime(
  isoUtc?: string | null,
  nowMs = Date.now()
): string {
  if (!isoUtc) return 'Vừa xong';
  const parsedMs = new Date(isoUtc).getTime();
  if (!Number.isFinite(parsedMs)) return 'Vừa xong';

  const diffSec = Math.floor((nowMs - parsedMs) / 1000);
  if (diffSec < 60) return 'Vừa xong';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} giờ trước`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay} ngày trước`;

  return formatLocalTime(isoUtc);
}

