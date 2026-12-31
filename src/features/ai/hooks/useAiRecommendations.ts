import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { aiApi, type AiEventType } from '@/api/ai.api';
import { auctionApi } from '@/api/auction.api';
import { ApiError } from '@/api/client';
import type { Auction } from '@/contracts/api.generated';
import { generateIdempotencyKey } from '@/lib/idempotency';
import {
  fetchFallbackAuctions,
} from '../utils/recommendationFallback';
import type { RecommendationDisplaySource } from '../utils/fraudLabels';

export interface HydratedRecommendationResult {
  auctions: Auction[];
  source: RecommendationDisplaySource;
  scoresByAuctionId: Record<string, number>;
}

async function hydrateAuctionIds(
  queryClient: ReturnType<typeof useQueryClient>,
  auctionIds: string[]
): Promise<Auction[]> {
  if (auctionIds.length === 0) return [];
  const results = await Promise.allSettled(
    auctionIds.map((id) =>
      queryClient.fetchQuery({
        queryKey: ['auctions', 'detail', id],
        queryFn: () => auctionApi.getAuction(id),
        staleTime: 30_000,
      })
    )
  );
  const auctions: Auction[] = [];
  for (const result of results) {
    if (result.status === 'fulfilled' && result.value) {
      auctions.push(result.value);
    }
  }
  return auctions;
}

function isAuthOrClientInputError(err: unknown): boolean {
  if (err instanceof ApiError) {
    return (
      err.statusCode === 400 ||
      err.statusCode === 401 ||
      err.statusCode === 403 ||
      err.statusCode === 404
    );
  }
  return false;
}

export function useForMeRecommendations(options: {
  enabled: boolean;
  userId?: string | null;
  limit?: number;
}) {
  const queryClient = useQueryClient();
  const limit = options.limit ?? 4;

  return useQuery<HydratedRecommendationResult, Error>({
    queryKey: ['ai', 'recommendations', 'for-me', options.userId ?? 'anon', limit],
    enabled: options.enabled && Boolean(options.userId),
    staleTime: 45_000,
    retry: false,
    queryFn: async ({ signal }) => {
      try {
        const res = await aiApi.getForMeRecommendations(limit, signal);
        const ids = res.items.map((item) => item.auctionId);
        const scoresByAuctionId: Record<string, number> = {};
        for (const item of res.items) {
          scoresByAuctionId[item.auctionId] = item.score;
        }
        const auctions = await hydrateAuctionIds(queryClient, ids);
        return {
          auctions,
          source: res.source,
          scoresByAuctionId,
        };
      } catch (err) {
        if (isAuthOrClientInputError(err)) {
          return {
            auctions: [],
            source: 'fallback',
            scoresByAuctionId: {},
          };
        }
        const fallbackAuctions = await fetchFallbackAuctions({
          limit,
          currentUserId: options.userId,
        });
        return {
          auctions: fallbackAuctions,
          source: 'fallback',
          scoresByAuctionId: {},
        };
      }
    },
  });
}

export function useSimilarAuctions(options: {
  auctionId?: string;
  categoryId?: string | null;
  userId?: string | null;
  isAiEligible: boolean;
  enabled: boolean;
  limit?: number;
}) {
  const queryClient = useQueryClient();
  const limit = options.limit ?? 4;

  return useQuery<HydratedRecommendationResult, Error>({
    queryKey: [
      'ai',
      'recommendations',
      'similar',
      options.auctionId ?? '',
      options.isAiEligible ? options.userId ?? 'user' : 'public',
      options.categoryId ?? '',
      limit,
    ],
    enabled: options.enabled && Boolean(options.auctionId),
    staleTime: 45_000,
    retry: false,
    queryFn: async ({ signal }) => {
      const auctionId = options.auctionId!;

      if (!options.isAiEligible) {
        const publicAuctions = await fetchFallbackAuctions({
          limit,
          categoryId: options.categoryId,
          excludeAuctionId: auctionId,
          currentUserId: options.userId,
        });
        return {
          auctions: publicAuctions,
          source: 'category',
          scoresByAuctionId: {},
        };
      }

      try {
        const res = await aiApi.getSimilarAuctions(auctionId, limit, signal);
        const ids = res.items.map((item) => item.auctionId);
        const scoresByAuctionId: Record<string, number> = {};
        for (const item of res.items) {
          scoresByAuctionId[item.auctionId] = item.score;
        }
        const auctions = await hydrateAuctionIds(queryClient, ids);
        return {
          auctions,
          source: res.source,
          scoresByAuctionId,
        };
      } catch (err) {
        if (err instanceof ApiError && err.statusCode === 404) {
          return {
            auctions: [],
            source: 'fallback',
            scoresByAuctionId: {},
          };
        }
        const fallbackAuctions = await fetchFallbackAuctions({
          limit,
          categoryId: options.categoryId,
          excludeAuctionId: auctionId,
          currentUserId: options.userId,
        });
        return {
          auctions: fallbackAuctions,
          source: 'fallback',
          scoresByAuctionId: {},
        };
      }
    },
  });
}

export function useTrackAiEvent() {
  const queryClient = useQueryClient();

  return useCallback(
    async (auctionId: string, type: AiEventType): Promise<boolean> => {
      try {
        await aiApi.trackEvent(
          {
            auctionId,
            type,
            occurredAt: new Date().toISOString(),
          },
          generateIdempotencyKey()
        );
        if (type === 'watch') {
          void queryClient.invalidateQueries({
            queryKey: ['ai', 'recommendations', 'for-me'],
          });
        }
        return true;
      } catch {
        // Silent best-effort telemetry: never block bidding or show intrusive errors.
        return false;
      }
    },
    [queryClient]
  );
}
