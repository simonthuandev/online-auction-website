import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { paymentApi, type CreatePaymentInput } from '@/api/payment.api';
import type { Payment } from '@/contracts/api.generated';
import {
  ORDER_QUERY_KEYS,
  invalidateOrderQueries,
} from '@/features/orders/hooks/useOrders';
import { getOrderErrorStatusCode } from '@/features/orders/utils/orderHelpers';
import { shouldPollPayment } from '../utils/paymentHelpers';

export const PAYMENT_POLL_INTERVAL_MS = 20_000;

/**
 * Fetches current payment attempt for an order.
 * - 404 means no payment has been created yet (not treated as an error retry).
 * - Polls every 20s ONLY while status === 'PENDING' and document tab is visible.
 */
export function usePaymentByOrder(orderId?: string, enabled = true) {
  return useQuery<Payment, Error>({
    queryKey: ORDER_QUERY_KEYS.payment(orderId || ''),
    queryFn: () => {
      if (!orderId) throw new Error('Mã đơn hàng không hợp lệ');
      return paymentApi.getPaymentByOrderId(orderId);
    },
    enabled: Boolean(orderId) && enabled,
    staleTime: 1000 * 10,
    refetchOnWindowFocus: true,
    refetchOnMount: true,
    retry: (failureCount, error) => {
      const status = getOrderErrorStatusCode(error);
      if (status === 404 || status === 403) {
        return false;
      }
      return failureCount < 1;
    },
    refetchInterval: (query) => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
        return false;
      }
      const status = query.state.data?.status;
      return shouldPollPayment(status) ? PAYMENT_POLL_INTERVAL_MS : false;
    },
  });
}

/**
 * Mutation to create a payment attempt (COD or VNPAY) with Idempotency-Key.
 * Updates payment cache and invalidates order queries on success.
 */
export function useCreatePayment() {
  const queryClient = useQueryClient();

  return useMutation<
    Payment,
    Error,
    { input: CreatePaymentInput; idempotencyKey: string }
  >({
    mutationFn: ({ input, idempotencyKey }) =>
      paymentApi.createPayment(input, idempotencyKey),
    onSuccess: (payment) => {
      queryClient.setQueryData(
        ORDER_QUERY_KEYS.payment(payment.orderId),
        payment
      );
      void invalidateOrderQueries(queryClient, payment.orderId);
    },
  });
}

