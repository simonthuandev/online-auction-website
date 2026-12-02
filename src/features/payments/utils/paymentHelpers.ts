import type { PaymentMethod, PaymentStatus } from '../../../contracts/api.generated.ts';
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
  paymentMethod: PaymentMethod;
  key: string;
}

/**
 * Returns the existing Idempotency-Key if (orderId, paymentMethod) matches,
 * or generates a fresh UUID v4 if the user switched paymentMethod or orderId.
 */
export function getOrCreatePaymentKey(
  current: IdempotencyKeyState | null,
  orderId: string,
  paymentMethod: PaymentMethod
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
    className: 'bg-amber/10 text-amber border-amber/20',
    description: 'Yêu cầu thanh toán đã được ghi nhận và đang chờ xử lý.',
  },
  SUCCESS: {
    label: 'Thanh toán thành công',
    className: 'bg-emerald/10 text-emerald border-emerald/20',
    description: 'Giao dịch thanh toán đã hoàn tất.',
  },
  FAILED: {
    label: 'Thanh toán thất bại',
    className: 'bg-vermilion/10 text-vermilion border-vermilion/20',
    description: 'Giao dịch không thành công. Bạn có thể thử tạo lại yêu cầu thanh toán.',
  },
  EXPIRED: {
    label: 'Đã hết hạn',
    className: 'bg-stone text-muted border-hairline',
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
    className: 'bg-stone text-muted border-hairline',
    description: 'Trạng thái thanh toán hiện tại.',
  };
}

/**
 * Builds strict POST /api/payments body without amount or extra fields.
 */
export function buildCreatePaymentBody(
  orderId: string,
  paymentMethod: PaymentMethod
): { orderId: string; paymentMethod: PaymentMethod } {
  return {
    orderId: orderId.trim(),
    paymentMethod,
  };
}

