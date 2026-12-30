import { apiClient } from './client.ts';
import type {
  Payment,
  Schema,
  operations,
} from '../contracts/api.generated.ts';

export type PaymentMethodV03 = NonNullable<Payment['paymentMethod']>;
export type SavedCard = Schema<'SavedCard'>;
export type SavedCardList = Schema<'SavedCardList'>;
export type AuctionDeposit = Schema<'AuctionDeposit'>;
export type AuctionDepositPage = Schema<'AuctionDepositPage'>;
export type DepositStatus = AuctionDeposit['status'];

export type AddSavedCardInput =
  operations['payment_post__api_payment-methods_cards']['requestBody']['content']['application/json'];

export interface CreatePaymentInput {
  orderId: string;
  paymentMethod: PaymentMethodV03;
  cardId?: string;
}

export interface CreateDepositInput {
  auctionId: string;
  cardId: string;
}

export interface MyDepositsParams {
  page?: number;
  pageSize?: number;
  status?: DepositStatus;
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
   * Initiate a payment attempt (COD, VNPAY, or CARD) with Idempotency-Key header.
   * Body MUST contain ONLY { orderId, paymentMethod, cardId? } (never amount).
   * Calls POST /api/payments.
   */
  async createPayment(
    input: CreatePaymentInput,
    idempotencyKey: string
  ): Promise<Payment> {
    const payload: CreatePaymentInput = {
      orderId: input.orderId,
      paymentMethod: input.paymentMethod,
      ...(input.cardId ? { cardId: input.cardId } : {}),
    };

    const res = await apiClient.post<Payment>('/api/payments', payload, {
      headers: {
        'Idempotency-Key': idempotencyKey,
      },
    });
    return res.data;
  },

  /**
   * List masked saved cards of current user.
   * Calls GET /api/payment-methods/cards.
   */
  async getSavedCards(): Promise<SavedCardList> {
    const res = await apiClient.get<SavedCardList>('/api/payment-methods/cards');
    return res.data;
  },

  /**
   * Save a new demo card (masked on BE).
   * Calls POST /api/payment-methods/cards.
   */
  async addSavedCard(input: AddSavedCardInput): Promise<SavedCard> {
    const res = await apiClient.post<SavedCard>(
      '/api/payment-methods/cards',
      input
    );
    return res.data;
  },

  /**
   * Delete a saved card by ID.
   * Calls DELETE /api/payment-methods/cards/{id}.
   */
  async deleteSavedCard(cardId: string): Promise<{ deleted: boolean }> {
    const res = await apiClient.delete<{ deleted: boolean }>(
      `/api/payment-methods/cards/${cardId}`
    );
    return res.data;
  },

  /**
   * Pay auction deposit using a SavedCard with Idempotency-Key header.
   * Calls POST /api/deposits.
   */
  async createDeposit(
    input: CreateDepositInput,
    idempotencyKey: string
  ): Promise<AuctionDeposit> {
    const res = await apiClient.post<AuctionDeposit>('/api/deposits', input, {
      headers: {
        'Idempotency-Key': idempotencyKey,
      },
    });
    return res.data;
  },

  /**
   * List auction deposit history of current user.
   * Calls GET /api/deposits/me.
   */
  async getMyDeposits(params?: MyDepositsParams): Promise<AuctionDepositPage> {
    const res = await apiClient.get<AuctionDepositPage>('/api/deposits/me', {
      params,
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

