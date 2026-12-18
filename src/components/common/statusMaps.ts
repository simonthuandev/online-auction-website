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
    badgeClass: 'bg-[#FBF0E4] text-amber border-[#EED1B3]',
    dotClass: 'bg-amber animate-pulse',
  },
  PENDING: {
    label: 'Sắp mở',
    badgeClass: 'bg-stone text-ink border-hairline',
    dotClass: 'bg-muted',
  },
  ACTIVE: {
    label: 'Đang diễn ra',
    badgeClass: 'bg-vermilion text-white border-vermilion',
    dotClass: 'bg-white animate-pulse',
  },
  ENDED: {
    label: 'Đã kết thúc',
    badgeClass: 'bg-stone text-muted border-hairline',
    dotClass: 'bg-muted',
  },
  CANCELLED: {
    label: 'Đã hủy',
    badgeClass: 'bg-[#FBEBE8] text-vermilion border-[#F2C3BB]',
    dotClass: 'bg-vermilion',
  },
};

const PRODUCT_STATUS_MAP: Record<ProductStatus, StatusMeta> = {
  DRAFT: {
    label: 'Bản nháp',
    badgeClass: 'bg-stone text-muted border-hairline',
  },
  READY: {
    label: 'Sẵn sàng',
    badgeClass: 'bg-[#E8F5EC] text-emerald border-[#B8DFC4]',
  },
  RESERVED: {
    label: 'Đang giữ chỗ',
    badgeClass: 'bg-[#FBF0E4] text-amber border-[#EED1B3]',
  },
  IN_AUCTION: {
    label: 'Đang đấu giá',
    badgeClass: 'bg-[#FBEBE8] text-vermilion border-[#F2C3BB]',
  },
  SOLD: {
    label: 'Đã bán',
    badgeClass: 'bg-ink text-white border-ink',
  },
};

const PRODUCT_CONDITION_MAP: Record<ProductCondition, StatusMeta> = {
  NEW: {
    label: 'Mới 100%',
    badgeClass: 'bg-[#E8F5EC] text-emerald border-[#B8DFC4]',
  },
  LIKE_NEW: {
    label: 'Như mới',
    badgeClass: 'bg-stone text-ink border-hairline',
  },
  USED: {
    label: 'Đã qua sử dụng',
    badgeClass: 'bg-stone text-muted border-hairline',
  },
};

const ORDER_STATUS_MAP: Record<OrderStatus, StatusMeta> = {
  PENDING_PAYMENT: {
    label: 'Chờ thanh toán',
    badgeClass: 'bg-[#FBF0E4] text-amber border-[#EED1B3]',
    dotClass: 'bg-amber',
  },
  PAID: {
    label: 'Đã thanh toán',
    badgeClass: 'bg-[#E8F5EC] text-emerald border-[#B8DFC4]',
    dotClass: 'bg-emerald',
  },
  COMPLETED: {
    label: 'Hoàn tất',
    badgeClass: 'bg-[#E8F5EC] text-emerald border-[#B8DFC4]',
    dotClass: 'bg-emerald',
  },
  CANCELLED: {
    label: 'Đã hủy',
    badgeClass: 'bg-stone text-muted border-hairline',
    dotClass: 'bg-muted',
  },
};

const PAYMENT_STATUS_MAP: Record<PaymentStatus, StatusMeta> = {
  PENDING: {
    label: 'Chờ xác nhận',
    badgeClass: 'bg-[#FBF0E4] text-amber border-[#EED1B3]',
  },
  SUCCESS: {
    label: 'Thành công',
    badgeClass: 'bg-[#E8F5EC] text-emerald border-[#B8DFC4]',
  },
  FAILED: {
    label: 'Thất bại',
    badgeClass: 'bg-[#FBEBE8] text-vermilion border-[#F2C3BB]',
  },
  EXPIRED: {
    label: 'Đã hết hạn',
    badgeClass: 'bg-stone text-muted border-hairline',
  },
};

const PAYMENT_METHOD_MAP: Record<PaymentMethod, StatusMeta> = {
  COD: {
    label: 'Thanh toán COD',
    badgeClass: 'bg-stone text-ink border-hairline',
  },
  VNPAY: {
    label: 'VNPay',
    badgeClass: 'bg-stone text-ink border-hairline',
  },
};

const NOTIFICATION_TYPE_MAP: Record<NotificationType, StatusMeta> = {
  OUTBID: {
    label: 'Bị vượt giá',
    badgeClass: 'bg-[#FBF0E4] text-amber border-[#EED1B3]',
  },
  AUCTION_WON: {
    label: 'Thắng đấu giá',
    badgeClass: 'bg-[#E8F5EC] text-emerald border-[#B8DFC4]',
  },
  AUCTION_ENDED: {
    label: 'Phiên kết thúc',
    badgeClass: 'bg-stone text-ink border-hairline',
  },
  PAYMENT_SUCCESS: {
    label: 'Thanh toán thành công',
    badgeClass: 'bg-[#E8F5EC] text-emerald border-[#B8DFC4]',
  },
};

const NOTIFICATION_READ_MAP: Record<NotificationFilterStatus, StatusMeta> = {
  UNREAD: {
    label: 'Chưa đọc',
    badgeClass: 'bg-[#FBEBE8] text-vermilion border-[#F2C3BB]',
  },
  READ: {
    label: 'Đã đọc',
    badgeClass: 'bg-stone text-muted border-hairline',
  },
};

const USER_ROLE_MAP: Record<UserRole, StatusMeta> = {
  USER: {
    label: 'Thành viên',
    badgeClass: 'bg-stone text-ink border-hairline',
  },
  SELLER: {
    label: 'Người bán',
    badgeClass: 'bg-[#E8F5EC] text-emerald border-[#B8DFC4]',
  },
  ADMIN: {
    label: 'Quản trị viên',
    badgeClass: 'bg-[#FBEBE8] text-vermilion border-[#F2C3BB]',
  },
};

const UNKNOWN_STATUS_META: StatusMeta = {
  label: 'Không xác định',
  badgeClass: 'bg-stone text-muted border-hairline',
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
