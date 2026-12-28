import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import {
  paymentApi,
  type AddSavedCardInput,
  type CreateDepositInput,
  type MyDepositsParams,
} from '@/api/payment.api';
import type {
  AuctionDeposit,
  AuctionDepositPage,
  SavedCard,
  SavedCardList,
} from '@/api/payment.api';

export const PAYMENT_METHOD_QUERY_KEYS = {
  cards: ['payment-methods', 'cards'] as const,
  depositsAll: ['deposits', 'me'] as const,
  deposits: (params?: MyDepositsParams) => ['deposits', 'me', params] as const,
};

export function useSavedCards(enabled = true) {
  return useQuery<SavedCardList, Error>({
    queryKey: PAYMENT_METHOD_QUERY_KEYS.cards,
    queryFn: () => paymentApi.getSavedCards(),
    enabled,
    staleTime: 1000 * 30,
  });
}

export function useAddSavedCard() {
  const queryClient = useQueryClient();

  return useMutation<SavedCard, Error, AddSavedCardInput>({
    mutationFn: (input) => paymentApi.addSavedCard(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: PAYMENT_METHOD_QUERY_KEYS.cards,
      });
    },
  });
}

export function useDeleteSavedCard() {
  const queryClient = useQueryClient();

  return useMutation<{ deleted: boolean }, Error, string>({
    mutationFn: (cardId) => paymentApi.deleteSavedCard(cardId),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: PAYMENT_METHOD_QUERY_KEYS.cards,
      });
    },
  });
}

export function useMyDeposits(params?: MyDepositsParams, enabled = true) {
  return useQuery<AuctionDepositPage, Error>({
    queryKey: PAYMENT_METHOD_QUERY_KEYS.deposits(params),
    queryFn: () => paymentApi.getMyDeposits(params),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 1000 * 20,
  });
}

export function useCreateDeposit() {
  const queryClient = useQueryClient();

  return useMutation<
    AuctionDeposit,
    Error,
    { input: CreateDepositInput; idempotencyKey: string }
  >({
    mutationFn: ({ input, idempotencyKey }) =>
      paymentApi.createDeposit(input, idempotencyKey),
    onSuccess: (deposit) => {
      void queryClient.invalidateQueries({
        queryKey: PAYMENT_METHOD_QUERY_KEYS.depositsAll,
      });
      void queryClient.invalidateQueries({
        queryKey: ['auctions', 'detail', deposit.auctionId, 'deposit-status'],
      });
    },
  });
}

