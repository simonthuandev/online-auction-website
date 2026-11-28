import { apiClient } from './client.ts';
import type { Payment, PaymentMethod } from '../contracts/api.generated.ts';

export interface CreatePaymentInput {
  orderId: string;
  paymentMethod: PaymentMethod;
}

export interface VnpayReturnQuery {
  [key: string]: string;
}

export interface VnpayReturnResponse {
  RspCode: string;
  Message: string;
}

export const paymentApi = {
  /**
   * Fetch current payment attempt for an order.
   * Returns 404 when no payment has been initiated yet.
   * Calls GET /api/payments/order/{orderId}.
   */
  async getPaymentByOrderId(orderId: string): Promise<Payment> {
    const res = await apiClient.get<Payment>(`/api/payments/order/${orderId}`);
    return res.data;
  },

  /**
   * Initiate a payment attempt (COD or VNPAY) with Idempotency-Key header.
   * Body MUST contain ONLY { orderId, paymentMethod } (never amount).
   * Calls POST /api/payments.
   */
  async createPayment(
    input: CreatePaymentInput,
    idempotencyKey: string
  ): Promise<Payment> {
    const payload: CreatePaymentInput = {
      orderId: input.orderId,
      paymentMethod: input.paymentMethod,
    };

    const res = await apiClient.post<Payment>('/api/payments', payload, {
      headers: {
        'Idempotency-Key': idempotencyKey,
      },
    });
    return res.data;
  },

  /**
   * Admin action: confirm COD cash collection.
   * Calls POST /api/payments/{id}/cod/confirm.
   */
  async confirmCod(paymentId: string): Promise<Payment> {
    const res = await apiClient.post<Payment>(
      `/api/payments/${paymentId}/cod/confirm`
    );
    return res.data;
  },

  /**
   * Placeholder for D9: forward VNPay return query params to backend for verification.
   * Calls GET /api/payments/vnpay/return.
   */
  async verifyVnpayReturn(
    query: VnpayReturnQuery
  ): Promise<VnpayReturnResponse> {
    const res = await apiClient.get<VnpayReturnResponse>(
      '/api/payments/vnpay/return',
      { params: query }
    );
    return res.data;
  },
};

