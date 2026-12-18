import type {
  AuctionStatus,
  NotificationFilterStatus,
  NotificationType,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ProductCondition,
  ProductStatus,
  UserRole,
} from '@/contracts/api.generated';

export type StatusDomain =
  | 'auction'
  | 'product'
  | 'condition'
  | 'order'
  | 'payment'
  | 'paymentMethod'
  | 'notification'
  | 'notificationRead'
  | 'role';

export interface StatusMeta {
  label: string;
  badgeClass: string;
  dotClass?: string;
}

const AUCTION_STATUS_MAP: Record<AuctionStatus, StatusMeta> = {
  INITIALIZING: {
    label: 'Đang khởi tạo',
    badgeClass: 'bg-amber-soft text-amber-strong border-amber-border',
    dotClass: 'bg-amber animate-pulse',
  },
  PENDING: {
    label: 'Sắp mở',
    badgeClass:
      'bg-primary-container text-on-primary-container border-primary/25',
    dotClass: 'bg-primary',
  },
  ACTIVE: {
    label: 'Đang diễn ra',
    badgeClass: 'bg-danger-strong text-white border-danger-strong',
    dotClass: 'bg-white animate-pulse',
  },
  ENDED: {
    label: 'Đã kết thúc',
    badgeClass: 'bg-slate-700 text-white border-slate-700',
    dotClass: 'bg-slate-300',
  },
  CANCELLED: {
    label: 'Đã hủy',
    badgeClass: 'bg-danger-soft text-danger-strong border-danger-border',
    dotClass: 'bg-danger-strong',
  },
};

const PRODUCT_STATUS_MAP: Record<ProductStatus, StatusMeta> = {
  DRAFT: {
    label: 'Bản nháp',
    badgeClass: 'bg-surface-container text-muted border-outline',
  },
  READY: {
    label: 'Sẵn sàng',
    badgeClass: 'bg-emerald-strong text-white border-emerald-strong',
    dotClass: 'bg-white',
  },
  RESERVED: {
    label: 'Đang giữ chỗ',
    badgeClass: 'bg-amber-soft text-amber-strong border-amber-border',
  },
  IN_AUCTION: {
    label: 'Đang đấu giá',
    badgeClass: 'bg-danger-strong text-white border-danger-strong',
    dotClass: 'bg-white animate-pulse',
  },
  SOLD: {
    label: 'Đã bán',
    badgeClass: 'bg-slate-700 text-white border-slate-700',
  },
};

const PRODUCT_CONDITION_MAP: Record<ProductCondition, StatusMeta> = {
  NEW: {
    label: 'Mới 100%',
    badgeClass: 'bg-emerald-soft text-emerald-strong border-emerald-border',
  },
  LIKE_NEW: {
    label: 'Như mới',
    badgeClass: 'bg-white/95 text-ink border-hairline',
  },
  USED: {
    label: 'Đã qua sử dụng',
    badgeClass: 'bg-white/95 text-muted border-outline',
  },
};

const ORDER_STATUS_MAP: Record<OrderStatus, StatusMeta> = {
  PENDING_PAYMENT: {
    label: 'Chờ thanh toán',
    badgeClass: 'bg-amber-soft text-amber-strong border-amber-border',
    dotClass: 'bg-amber',
  },
  PAID: {
    label: 'Đã thanh toán',
    badgeClass: 'bg-emerald-soft text-emerald-strong border-emerald-border',
    dotClass: 'bg-emerald-strong',
  },
  COMPLETED: {
    label: 'Hoàn tất',
    badgeClass: 'bg-emerald-strong text-white border-emerald-strong',
    dotClass: 'bg-white',
  },
  CANCELLED: {
    label: 'Đã hủy',
    badgeClass: 'bg-danger-soft text-danger-strong border-danger-border',
    dotClass: 'bg-danger-strong',
  },
};

const PAYMENT_STATUS_MAP: Record<PaymentStatus, StatusMeta> = {
  PENDING: {
    label: 'Chờ xác nhận',
    badgeClass: 'bg-amber-soft text-amber-strong border-amber-border',
  },
  SUCCESS: {
    label: 'Thành công',
    badgeClass: 'bg-emerald-soft text-emerald-strong border-emerald-border',
  },
  FAILED: {
    label: 'Thất bại',
    badgeClass: 'bg-danger-soft text-danger-strong border-danger-border',
  },
  EXPIRED: {
    label: 'Đã hết hạn',
    badgeClass: 'bg-surface-container text-muted border-outline',
  },
};

const PAYMENT_METHOD_MAP: Record<PaymentMethod, StatusMeta> = {
  COD: {
    label: 'Thanh toán COD',
    badgeClass:
      'bg-surface-low text-on-primary-container border-primary/20',
  },
  VNPAY: {
    label: 'VNPay',
    badgeClass:
      'bg-surface-low text-on-primary-container border-primary/20',
  },
};

const NOTIFICATION_TYPE_MAP: Record<NotificationType, StatusMeta> = {
  OUTBID: {
    label: 'Bị vượt giá',
    badgeClass: 'bg-amber-soft text-amber-strong border-amber-border',
  },
  AUCTION_WON: {
    label: 'Thắng đấu giá',
    badgeClass: 'bg-emerald-soft text-emerald-strong border-emerald-border',
  },
  AUCTION_ENDED: {
    label: 'Phiên kết thúc',
    badgeClass:
      'bg-primary-container text-on-primary-container border-primary/20',
  },
  PAYMENT_SUCCESS: {
    label: 'Thanh toán thành công',
    badgeClass: 'bg-emerald-soft text-emerald-strong border-emerald-border',
  },
};

const NOTIFICATION_READ_MAP: Record<NotificationFilterStatus, StatusMeta> = {
  UNREAD: {
    label: 'Chưa đọc',
    badgeClass: 'bg-danger-soft text-danger-strong border-danger-border',
  },
  READ: {
    label: 'Đã đọc',
    badgeClass: 'bg-surface-low text-muted border-hairline',
  },
};

const USER_ROLE_MAP: Record<UserRole, StatusMeta> = {
  USER: {
    label: 'Thành viên',
    badgeClass: 'bg-surface-low text-ink border-hairline',
  },
  SELLER: {
    label: 'Người bán',
    badgeClass:
      'bg-primary-container text-on-primary-container border-primary/20',
  },
  ADMIN: {
    label: 'Quản trị viên',
    badgeClass: 'bg-danger-soft text-danger-strong border-danger-border',
  },
};

const UNKNOWN_STATUS_META: StatusMeta = {
  label: 'Không xác định',
  badgeClass: 'bg-surface-low text-muted border-hairline',
  dotClass: 'bg-muted',
};

const DOMAIN_MAPS: Record<StatusDomain, Record<string, StatusMeta>> = {
  auction: AUCTION_STATUS_MAP,
  product: PRODUCT_STATUS_MAP,
  condition: PRODUCT_CONDITION_MAP,
  order: ORDER_STATUS_MAP,
  payment: PAYMENT_STATUS_MAP,
  paymentMethod: PAYMENT_METHOD_MAP,
  notification: NOTIFICATION_TYPE_MAP,
  notificationRead: NOTIFICATION_READ_MAP,
  role: USER_ROLE_MAP,
};

/**
 * Resolves Vietnamese label and DESIGN.md token styles for any backend enum.
 * Never exposes raw uppercase English enum codes in UI text.
 */
export function getStatusMeta(
  domain: StatusDomain,
  value?: string | null
): StatusMeta {
  if (!value) {
    return UNKNOWN_STATUS_META;
  }
  const normalized = value.trim().toUpperCase();
  return DOMAIN_MAPS[domain]?.[normalized] ?? UNKNOWN_STATUS_META;
}

/**
 * Returns localized Vietnamese role label matching DESIGN.md section 4.
 */
export function getRoleLabel(role?: UserRole | string | null): string {
  if (!role) return 'Thành viên';
  const normalized = role.trim().toUpperCase();
  return USER_ROLE_MAP[normalized as UserRole]?.label ?? 'Thành viên';
}
