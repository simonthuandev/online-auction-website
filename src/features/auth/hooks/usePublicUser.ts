import { useQuery } from '@tanstack/react-query';
import { authApi } from '@/api/auth.api';
import { ApiError } from '@/api/client';
import type { PublicUserProfile } from '@/contracts/api.generated';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function usePublicUser(userId?: string) {
  const normalizedId = userId?.trim();
  const isValid = Boolean(normalizedId && UUID_PATTERN.test(normalizedId));

  return useQuery<PublicUserProfile, Error>({
    queryKey: ['auth', 'publicUser', normalizedId],
    queryFn: () => authApi.getPublicUser(normalizedId!),
    enabled: isValid,
    staleTime: 1000 * 60 * 5,
    retry: (failureCount, error) => {
      if (error instanceof ApiError && error.statusCode === 404) {
        return false;
      }
      return failureCount < 1;
    },
  });
}
