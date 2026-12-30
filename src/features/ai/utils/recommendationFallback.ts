import { auctionApi } from '@/api/auction.api';
import type { Auction } from '@/contracts/api.generated';

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

export interface FallbackRecommendationOptions {
  limit?: number;
  categoryId?: string | null;
  excludeAuctionId?: string | null;
  currentUserId?: string | null;
}

function isEligibleAuction(
  auction: Auction,
  nowMs: number,
  options: FallbackRecommendationOptions
): boolean {
  if (!auction?.id) return false;
  if (options.excludeAuctionId && auction.id === options.excludeAuctionId) {
    return false;
  }
  if (options.currentUserId && auction.sellerId === options.currentUserId) {
    return false;
  }

  if (auction.status === 'ACTIVE') {
    const endMs = Date.parse(auction.endTime);
    return Number.isFinite(endMs) && endMs > nowMs;
  }

  if (auction.status === 'PENDING') {
    const startMs = Date.parse(auction.startTime);
    return (
      Number.isFinite(startMs) &&
      startMs > nowMs &&
      startMs <= nowMs + TWENTY_FOUR_HOURS_MS
    );
  }

  return false;
}

/**
 * P08 client-side fallback when AI recommendation endpoints time out (>800 ms),
 * fail with 5xx/network errors, or when browsing as Guest / SELLER.
 */
export async function fetchFallbackAuctions(
  options: FallbackRecommendationOptions = {}
): Promise<Auction[]> {
  const limit = Math.max(1, Math.min(20, options.limit ?? 4));
  const fetchSize = Math.max(limit * 3, 12);
  const categoryId = options.categoryId || undefined;
  const nowMs = Date.now();

  const requests: Promise<Auction[]>[] = [];

  if (categoryId) {
    requests.push(
      auctionApi
        .getAuctions({
          status: 'ACTIVE',
          sort: 'ending_soon',
          categoryId,
          page: 1,
          pageSize: fetchSize,
        })
        .then((page) => page.items ?? [])
        .catch(() => []),
      auctionApi
        .getAuctions({
          status: 'PENDING',
          sort: 'starting_soon',
          categoryId,
          page: 1,
          pageSize: fetchSize,
        })
        .then((page) => page.items ?? [])
        .catch(() => [])
    );
  }

  requests.push(
    auctionApi
      .getAuctions({
        status: 'ACTIVE',
        sort: 'ending_soon',
        page: 1,
        pageSize: fetchSize,
      })
      .then((page) => page.items ?? [])
      .catch(() => []),
    auctionApi
      .getAuctions({
        status: 'PENDING',
        sort: 'starting_soon',
        page: 1,
        pageSize: fetchSize,
      })
      .then((page) => page.items ?? [])
      .catch(() => [])
  );

  const settled = await Promise.all(requests);
  const deduped = new Map<string, Auction>();

  for (const list of settled) {
    for (const auction of list) {
      if (!deduped.has(auction.id) && isEligibleAuction(auction, nowMs, options)) {
        deduped.set(auction.id, auction);
      }
    }
  }

  const sorted = Array.from(deduped.values()).sort((a, b) => {
    const aCatMatch = categoryId && a.categoryId === categoryId ? 0 : 1;
    const bCatMatch = categoryId && b.categoryId === categoryId ? 0 : 1;
    if (aCatMatch !== bCatMatch) return aCatMatch - bCatMatch;

    const aEnd = Date.parse(a.endTime);
    const bEnd = Date.parse(b.endTime);
    if (Number.isFinite(aEnd) && Number.isFinite(bEnd) && aEnd !== bEnd) {
      return aEnd - bEnd;
    }

    return a.id.localeCompare(b.id);
  });

  return sorted.slice(0, limit);
}
