import type {
  Payment,
  PaymentStatus,
} from '../../../contracts/api.generated.ts';
import type { PaymentMethodV03 } from '../../../api/payment.api.ts';
import { generateIdempotencyKey } from '../../../lib/idempotency.ts';

/**
 * Checks whether VNPay is enabled via VITE_ENABLE_VNPAY === "true".
 */
export function isVnpayEnabled(rawFlag?: string): boolean {
  if (rawFlag !== undefined) {
    return rawFlag.trim() === 'true';
  }
  try {
    const envVal =
      typeof import.meta !== 'undefined'
        ? (import.meta as { env?: Record<string, string | undefined> }).env
            ?.VITE_ENABLE_VNPAY
        : undefined;
    return envVal?.trim() === 'true';
  } catch {
    return false;
  }
}

/**
 * Validates that a payment redirect URL is a safe http/https URL.
 */
export function isSafePaymentRedirectUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export interface IdempotencyKeyState {
  orderId: string;
  paymentMethod: PaymentMethodV03;
  key: string;
}

/**
 * Returns the existing Idempotency-Key if (orderId, paymentMethod) matches,
 * or generates a fresh UUID v4 if the user switched paymentMethod or orderId.
 */
export function getOrCreatePaymentKey(
  current: IdempotencyKeyState | null,
  orderId: string,
  paymentMethod: PaymentMethodV03
): IdempotencyKeyState {
  if (
    current &&
    current.orderId === orderId &&
    current.paymentMethod === paymentMethod &&
    current.key.length >= 8
  ) {
    return current;
  }

  return {
    orderId,
    paymentMethod,
    key: generateIdempotencyKey(),
  };
}

/**
 * Determines whether polling should remain active for a payment.
 * Only polls while payment is PENDING.
 */
export function shouldPollPayment(status?: PaymentStatus | string): boolean {
  return status === 'PENDING';
}

export interface PaymentStatusMeta {
  label: string;
  className: string;
  description: string;
}

export const PAYMENT_STATUS_CONFIG: Record<PaymentStatus, PaymentStatusMeta> = {
  PENDING: {
    label: 'Đang chờ xác nhận',
    className: 'bg-amber-soft text-amber-strong border-amber-border',
    description: 'Yêu cầu thanh toán đã được ghi nhận và đang chờ xử lý.',
  },
  SUCCESS: {
    label: 'Thanh toán thành công',
    className: 'bg-emerald-soft text-emerald-strong border-emerald-border',
    description: 'Giao dịch thanh toán đã hoàn tất.',
  },
  FAILED: {
    label: 'Thanh toán thất bại',
    className: 'bg-danger-soft text-danger-strong border-danger-border',
    description: 'Giao dịch không thành công. Bạn có thể thử tạo lại yêu cầu thanh toán.',
  },
  EXPIRED: {
    label: 'Đã hết hạn',
    className: 'bg-surface-container text-muted border-outline',
    description: 'Yêu cầu thanh toán đã hết hạn. Bạn có thể tạo yêu cầu thanh toán mới.',
  },
};

export function getPaymentStatusMeta(
  status?: PaymentStatus | string
): PaymentStatusMeta {
  if (status && status in PAYMENT_STATUS_CONFIG) {
    return PAYMENT_STATUS_CONFIG[status as PaymentStatus];
  }
  return {
    label: status || 'Không xác định',
    className: 'bg-surface-low text-muted border-hairline',
    description: 'Trạng thái thanh toán hiện tại.',
  };
}

export const VNPAY_PENDING_ORDER_STORAGE_KEY = 'vnpay_pending_order_id';

const UUID_EXACT_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UUID_EMBEDDED_REGEX =
  /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

function getDefaultSessionStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage;
    }
  } catch {
    // Ignore restricted sessionStorage access
  }
  return null;
}

/**
 * Persists the orderId before redirecting out to VNPay gateway.
 */
export function saveVnpayPendingOrderId(
  orderId: string,
  storage: Storage | null = getDefaultSessionStorage()
): void {
  const trimmed = typeof orderId === 'string' ? orderId.trim() : '';
  if (!trimmed || !storage) return;
  try {
    storage.setItem(VNPAY_PENDING_ORDER_STORAGE_KEY, trimmed);
  } catch {
    // Ignore storage quota/security errors
  }
}

/**
 * Reads the pending VNPay orderId fallback from sessionStorage if it is a valid UUID.
 */
export function getVnpayPendingOrderId(
  storage: Storage | null = getDefaultSessionStorage()
): string | undefined {
  if (!storage) return undefined;
  try {
    const raw = storage.getItem(VNPAY_PENDING_ORDER_STORAGE_KEY)?.trim();
    return raw && UUID_EXACT_REGEX.test(raw) ? raw : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Clears the pending VNPay orderId fallback from sessionStorage.
 */
export function clearVnpayPendingOrderId(
  storage: Storage | null = getDefaultSessionStorage()
): void {
  if (!storage) return;
  try {
    storage.removeItem(VNPAY_PENDING_ORDER_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

/**
 * Extracts orderId from VNPay return URL query:
 * 1) explicit ?orderId=<uuid>
 * 2) embedded UUID in vnp_OrderInfo ("Thanh toan don hang <uuid>")
 * 3) fallback sessionStorage vnpay_pending_order_id
 */
export function extractOrderIdFromVnpayQuery(
  searchParams: URLSearchParams,
  storage: Storage | null = getDefaultSessionStorage()
): string | undefined {
  const directOrderId = searchParams.get('orderId')?.trim();
  if (directOrderId && UUID_EXACT_REGEX.test(directOrderId)) {
    return directOrderId;
  }

  const orderInfo = searchParams.get('vnp_OrderInfo');
  if (orderInfo) {
    const embeddedMatch = UUID_EMBEDDED_REGEX.exec(orderInfo);
    if (embeddedMatch?.[0]) {
      return embeddedMatch[0];
    }
  }

  return getVnpayPendingOrderId(storage);
}

/**
 * Collects all vnp_* query parameters for GET /api/payments/vnpay/return verification.
 */
export function extractVnpayQueryParams(
  searchParams: URLSearchParams
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of searchParams.entries()) {
    if (key.startsWith('vnp_')) {
      result[key] = value;
    }
  }
  return result;
}

export function isOrderSettledStatus(status?: string | null): boolean {
  return status === 'PAID' || status === 'COMPLETED';
}

export function shouldContinueReturnOrderPoll(params: {
  isSignatureVerified: boolean;
  orderStatus?: string | null;
  pollCount: number;
  maxPolls?: number;
}): boolean {
  if (!params.isSignatureVerified) return false;
  if (isOrderSettledStatus(params.orderStatus) || params.orderStatus === 'CANCELLED') {
    return false;
  }
  const limit = params.maxPolls ?? 10;
  return params.pollCount < limit;
}

export type VnpayReturnClassificationKind =
  | 'verified_signature'
  | 'invalid_signature'
  | 'not_configured'
  | 'failed';

export interface VnpayReturnClassification {
  kind: VnpayReturnClassificationKind;
  rspCode: string;
  title: string;
  message: string;
}

const VNPAY_FAILURE_MESSAGES: Record<string, string> = {
  '07': 'Giao dịch bị nghi ngờ gian lận bởi ngân hàng phát hành.',
  '09': 'Thẻ hoặc tài khoản chưa đăng ký dịch vụ Internet Banking.',
  '10': 'Xác thực thông tin thẻ/tài khoản không đúng quá số lần quy định.',
  '11': 'Phiên giao dịch VNPay đã hết hạn chờ thanh toán. Bạn có thể quay lại đơn hàng để tạo yêu cầu mới.',
  '12': 'Thẻ hoặc tài khoản đang bị khóa.',
  '13': 'Nhập sai mật khẩu xác thực giao dịch (OTP).',
  '24': 'Bạn đã hủy giao dịch thanh toán trên cổng VNPay. Đơn hàng vẫn đang chờ thanh toán.',
  '51': 'Tài khoản không đủ số dư để thực hiện giao dịch.',
  '65': 'Tài khoản đã vượt hạn mức giao dịch trong ngày.',
  '75': 'Ngân hàng thanh toán đang bảo trì. Vui lòng thử lại sau.',
  '79': 'Nhập sai mật khẩu thanh toán quá số lần quy định.',
};

/**
 * Classifies backend GET /api/payments/vnpay/return response ({ RspCode, Message })
 * into a UI-safe status without ever marking the order PAID client-side.
 */
export function classifyVnpayReturnResponse(
  response?: { RspCode?: string; Message?: string } | null
): VnpayReturnClassification {
  const rspCode = (response?.RspCode || '99').trim();
  const rawMessageLower = (response?.Message || '').trim().toLowerCase();

  if (rspCode === '00') {
    return {
      kind: 'verified_signature',
      rspCode: '00',
      title: 'Đã xác nhận giao dịch từ VNPay',
      message:
        'Chữ ký giao dịch từ VNPay hợp lệ. Hệ thống đang đối soát trạng thái thanh toán từ máy chủ.',
    };
  }

  if (rspCode === '97') {
    return {
      kind: 'invalid_signature',
      rspCode: '97',
      title: 'Chữ ký VNPay không hợp lệ',
      message:
        'Không thể xác minh tính toàn vẹn của phản hồi thanh toán từ VNPay. Vui lòng kiểm tra trạng thái đơn hàng trước khi thử lại.',
    };
  }

  if (rspCode === '99' && rawMessageLower.includes('not configured')) {
    return {
      kind: 'not_configured',
      rspCode: '99',
      title: 'Cổng thanh toán VNPay chưa được cấu hình',
      message:
        'Máy chủ chưa bật cấu hình VNPay. Vui lòng quay lại đơn hàng và chọn thanh toán COD.',
    };
  }

  return {
    kind: 'failed',
    rspCode,
    title: 'Giao dịch VNPay không thành công',
    message:
      VNPAY_FAILURE_MESSAGES[rspCode] ??
      `Giao dịch VNPay chưa hoàn tất (mã phản hồi ${rspCode}). Bạn có thể quay lại đơn hàng để thanh toán lại.`,
  };
}

/**
 * Resolves the payment method from backend metadata without guessing COD when
 * paymentMethod is missing or a VNPay attempt has expired/failed (paymentUrl === null).
 */
export function resolvePaymentMethod(
  payment?: Pick<Payment, 'paymentMethod' | 'paymentUrl'> | null
): PaymentMethodV03 | null {
  if (!payment) return null;
  if (
    payment.paymentMethod === 'COD' ||
    payment.paymentMethod === 'VNPAY' ||
    payment.paymentMethod === 'CARD'
  ) {
    return payment.paymentMethod;
  }
  if (isSafePaymentRedirectUrl(payment.paymentUrl)) {
    return 'VNPAY';
  }
  return null;
}

/**
 * Determines whether the buyer can create a new payment attempt.
 * Allowed when no payment exists yet (404) or when the latest attempt is EXPIRED / FAILED.
 */
export function canRetryPayment(
  payment: Pick<Payment, 'status'> | undefined,
  isNoPaymentYet: boolean
): boolean {
  return (
    isNoPaymentYet ||
    !payment ||
    payment.status === 'FAILED' ||
    payment.status === 'EXPIRED'
  );
}

/**
 * Builds strict POST /api/payments body without amount or extra fields.
 */
export function buildCreatePaymentBody(
  orderId: string,
  paymentMethod: PaymentMethodV03,
  cardId?: string
): { orderId: string; paymentMethod: PaymentMethodV03; cardId?: string } {
  return {
    orderId: orderId.trim(),
    paymentMethod,
    ...(paymentMethod === 'CARD' && cardId ? { cardId: cardId.trim() } : {}),
  };
}

