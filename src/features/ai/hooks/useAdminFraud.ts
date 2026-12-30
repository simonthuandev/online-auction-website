import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  aiApi,
  type FraudCaseDetail,
  type FraudCaseListParams,
  type FraudCasePage,
  type FraudCaseStats,
  type ReviewFraudCaseInput,
} from '@/api/ai.api';

export const ADMIN_FRAUD_KEYS = {
  all: ['admin', 'fraud'] as const,
  stats: () => ['admin', 'fraud', 'stats'] as const,
  list: (params?: FraudCaseListParams) =>
    ['admin', 'fraud', 'cases', params ?? {}] as const,
  detail: (caseId: string) => ['admin', 'fraud', 'cases', 'detail', caseId] as const,
};

export function useAdminFraudStats(enabled = true) {
  return useQuery<FraudCaseStats, Error>({
    queryKey: ADMIN_FRAUD_KEYS.stats(),
    queryFn: () => aiApi.getAdminFraudStats(),
    enabled,
    staleTime: 15_000,
  });
}

export function useAdminFraudCases(
  params?: FraudCaseListParams,
  enabled = true
) {
  return useQuery<FraudCasePage, Error>({
    queryKey: ADMIN_FRAUD_KEYS.list(params),
    queryFn: () => aiApi.getAdminFraudCases(params),
    enabled,
    staleTime: 10_000,
  });
}

export function useAdminFraudCaseDetail(
  caseId: string | null | undefined,
  enabled = true
) {
  return useQuery<FraudCaseDetail, Error>({
    queryKey: ADMIN_FRAUD_KEYS.detail(caseId ?? ''),
    queryFn: () => aiApi.getAdminFraudCaseDetail(caseId!),
    enabled: enabled && Boolean(caseId),
    staleTime: 10_000,
  });
}

export function useReviewAdminFraudCase() {
  const queryClient = useQueryClient();

  return useMutation<
    FraudCaseDetail,
    Error,
    { caseId: string; body: ReviewFraudCaseInput }
  >({
    mutationFn: ({ caseId, body }) => aiApi.reviewAdminFraudCase(caseId, body),
    onSuccess: (updated) => {
      queryClient.setQueryData(ADMIN_FRAUD_KEYS.detail(updated.id), updated);
      void queryClient.invalidateQueries({ queryKey: ADMIN_FRAUD_KEYS.all });
    },
  });
}
