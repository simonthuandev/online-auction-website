import type {
  AuctionListParams,
  AuctionSortOption,
} from '../../../api/auction.api.ts';
import type {
  AuctionBidUpdatedPayload,
  AuctionStatus,
} from '../../../contracts/api.generated.ts';
import { addVnd, multiplyVnd, isPositiveVnd, isValidVnd } from '../../../lib/money.ts';

export interface FourTierDepositPreview {
  bps: number;
  percent: number;
  depositAmount: string;
}

/**
 * Computes 4-tier auction deposit preview strictly with BigInt VND:
 * - < 10M: 5% (500 bps)
 * - 10M .. < 50M: 10% (1000 bps)
 * - 50M .. < 150M: 15% (1500 bps)
 * - >= 150M: 20% (2000 bps)
 * Formula: (startingPrice * bps + 9999n) / 10000n
 */
export function calculateFourTierDeposit(
  startingPrice: string
): FourTierDepositPreview {
  if (!isValidVnd(startingPrice)) {
    return { bps: 500, percent: 5, depositAmount: '0' };
  }
  const price = BigInt(startingPrice.trim());
  let bps = 500;
  if (price >= 150_000_000n) {
    bps = 2000;
  } else if (price >= 50_000_000n) {
    bps = 1500;
  } else if (price >= 10_000_000n) {
    bps = 1000;
  }

  const depositAmount = ((price * BigInt(bps) + 9999n) / 10000n).toString();
  return {
    bps,
    percent: bps / 100,
    depositAmount,
  };
}

export interface NormalizedBidUpdate {
  auctionId: string;
  bidderId: string | null;
  currentPrice: string | null;
  previousBidderId: string | null;
  bidTime: string | null;
  version: number | undefined;
  endTime?: string;
  extended?: boolean;
  extensionCount?: number;
}

/**
 * Normalizes incoming auction:bid_updated payloads from backend
 * (newBidderId/currentPrice) with optional legacy fallbacks (bidderId/amount).
 */
export function parseAuctionBidUpdatedPayload(
  payload: AuctionBidUpdatedPayload
): NormalizedBidUpdate {
  return {
    auctionId: payload.auctionId,
    bidderId: payload.newBidderId ?? payload.bidderId ?? null,
    currentPrice: payload.currentPrice ?? payload.amount ?? null,
    previousBidderId: payload.previousBidderId ?? null,
    bidTime: payload.bidTime ?? payload.placedAt ?? payload.createdAt ?? null,
    version: typeof payload.version === 'number' ? payload.version : undefined,
    endTime: typeof payload.endTime === 'string' ? payload.endTime : undefined,
    extended: typeof payload.extended === 'boolean' ? payload.extended : undefined,
    extensionCount:
      typeof payload.extensionCount === 'number'
        ? payload.extensionCount
        : undefined,
  };
}

export const PUBLIC_AUCTION_STATUSES = ['ACTIVE', 'PENDING', 'ENDED'] as const;
export type PublicAuctionStatus = (typeof PUBLIC_AUCTION_STATUSES)[number];

export const SELLER_AUCTION_STATUSES = [
  'INITIALIZING',
  'PENDING',
  'ACTIVE',
  'ENDED',
  'CANCELLED',
] as const;
export type SellerAuctionStatus = (typeof SELLER_AUCTION_STATUSES)[number];

export const AUCTION_SORT_OPTIONS: ReadonlyArray<{
  value: AuctionSortOption;
  label: string;
}> = [
  { value: 'newest', label: 'Sắp xếp: Mới nhất' },
  { value: 'ending_soon', label: 'Sắp xếp: Sắp kết thúc sớm nhất' },
  { value: 'starting_soon', label: 'Sắp xếp: Sắp mở sớm nhất' },
  { value: 'price_asc', label: 'Sắp xếp: Giá thấp → cao' },
  { value: 'price_desc', label: 'Sắp xếp: Giá cao → thấp' },
];

const AUCTION_PRICE_REGEX = /^(0|[1-9][0-9]{0,15})$/;

export interface AuctionFilterState {
  page: number;
  pageSize: number;
  status?: PublicAuctionStatus;
  search?: string;
  categoryId?: string;
  minPrice?: string;
  maxPrice?: string;
  sort: AuctionSortOption;
}

export interface SellerAuctionFilterState {
  page: number;
  pageSize: number;
  status?: SellerAuctionStatus;
  search?: string;
}

function parseAuctionFilterCommon(searchParams: URLSearchParams): {
  page: number;
  pageSize: number;
  rawStatus?: string;
  search?: string;
  categoryId?: string;
  minPrice?: string;
  maxPrice?: string;
  sort: AuctionSortOption;
} {
  const rawPage = parseInt(searchParams.get('page') || '1', 10);
  const page = !isNaN(rawPage) && rawPage > 0 ? rawPage : 1;

  const rawPageSize = parseInt(searchParams.get('pageSize') || '12', 10);
  const pageSize =
    !isNaN(rawPageSize) && rawPageSize > 0 && rawPageSize <= 100 ? rawPageSize : 12;

  const rawStatus = searchParams.get('status')?.trim().toUpperCase();

  const rawSearch = searchParams.get('search')?.trim();
  const search = rawSearch && rawSearch.length > 0 ? rawSearch : undefined;

  const rawCategoryId = searchParams.get('categoryId')?.trim();
  const categoryId =
    rawCategoryId && rawCategoryId.length > 0 ? rawCategoryId : undefined;

  const rawMin = searchParams.get('minPrice')?.trim() ?? '';
  const rawMax = searchParams.get('maxPrice')?.trim() ?? '';
  let minPrice = AUCTION_PRICE_REGEX.test(rawMin) ? rawMin : undefined;
  let maxPrice = AUCTION_PRICE_REGEX.test(rawMax) ? rawMax : undefined;
  if (minPrice && maxPrice && BigInt(minPrice) > BigInt(maxPrice)) {
    minPrice = undefined;
    maxPrice = undefined;
  }

  const rawSort = searchParams.get('sort')?.trim();
  const sort: AuctionSortOption = AUCTION_SORT_OPTIONS.some(
    (opt) => opt.value === rawSort
  )
    ? (rawSort as AuctionSortOption)
    : 'newest';

  return {
    page,
    pageSize,
    rawStatus,
    search,
    categoryId,
    minPrice,
    maxPrice,
    sort,
  };
}

/**
 * Parse and sanitize URL search parameters into valid AuctionFilterState.
 * Prevents invalid/negative page numbers, out-of-range page sizes, malformed prices, and invalid statuses.
 */
export function parseAuctionFilters(searchParams: URLSearchParams): AuctionFilterState {
  const {
    page,
    pageSize,
    rawStatus,
    search,
    categoryId,
    minPrice,
    maxPrice,
    sort,
  } = parseAuctionFilterCommon(searchParams);
  const status =
    rawStatus && (PUBLIC_AUCTION_STATUSES as readonly string[]).includes(rawStatus)
      ? (rawStatus as PublicAuctionStatus)
      : undefined;

  return {
    page,
    pageSize,
    status,
    search,
    categoryId,
    minPrice,
    maxPrice,
    sort,
  };
}

/**
 * Converts UI AuctionFilterState to clean backend AuctionListParams.
 */
export function toAuctionApiParams(
  filters: AuctionFilterState
): AuctionListParams {
  return {
    page: filters.page,
    pageSize: filters.pageSize,
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.search ? { search: filters.search } : {}),
    ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
    ...(filters.minPrice ? { minPrice: filters.minPrice } : {}),
    ...(filters.maxPrice ? { maxPrice: filters.maxPrice } : {}),
    ...(filters.sort && filters.sort !== 'newest' ? { sort: filters.sort } : {}),
  };
}

/**
 * Parse and sanitize URL search parameters into valid SellerAuctionFilterState.
 * Accepts all 5 seller statuses including INITIALIZING and CANCELLED.
 */
export function parseSellerAuctionFilters(
  searchParams: URLSearchParams
): SellerAuctionFilterState {
  const { page, pageSize, rawStatus, search } = parseAuctionFilterCommon(searchParams);
  const status =
    rawStatus && (SELLER_AUCTION_STATUSES as readonly string[]).includes(rawStatus)
      ? (rawStatus as SellerAuctionStatus)
      : undefined;

  return {
    page,
    pageSize,
    status,
    search,
  };
}

/**
 * Convert AuctionFilterState into a URLSearchParams instance, omitting defaults to keep URLs clean.
 */
export function buildAuctionFilterParams(
  filters: Partial<AuctionFilterState | SellerAuctionFilterState>
): URLSearchParams {
  const params = new URLSearchParams();

  if (filters.page && filters.page > 1) {
    params.set('page', filters.page.toString());
  }

  if (filters.pageSize && filters.pageSize !== 12) {
    params.set('pageSize', filters.pageSize.toString());
  }

  if (filters.status) {
    params.set('status', filters.status);
  }

  if ('categoryId' in filters && filters.categoryId) {
    params.set('categoryId', filters.categoryId);
  }

  if ('minPrice' in filters && filters.minPrice) {
    params.set('minPrice', filters.minPrice);
  }

  if ('maxPrice' in filters && filters.maxPrice) {
    params.set('maxPrice', filters.maxPrice);
  }

  if ('sort' in filters && filters.sort && filters.sort !== 'newest') {
    params.set('sort', filters.sort);
  }

  if (filters.search) {
    params.set('search', filters.search);
  }

  return params;
}

/**
 * Convert SellerAuctionFilterState into URLSearchParams.
 */
export function buildSellerAuctionFilterParams(
  filters: SellerAuctionFilterState
): URLSearchParams {
  return buildAuctionFilterParams(filters);
}

export interface AuctionStatusMeta {
  label: string;
  badgeClass: string;
  dotClass: string;
}

/**
 * Get human-readable labels, styles and badge tokens for each auction status.
 */
export function getAuctionStatusMeta(status?: AuctionStatus): AuctionStatusMeta {
  switch (status) {
    case 'ACTIVE':
      return {
        label: 'Đang diễn ra',
        badgeClass: 'bg-danger-strong text-white border-danger-strong',
        dotClass: 'bg-white animate-pulse',
      };
    case 'PENDING':
      return {
        label: 'Sắp mở',
        badgeClass:
          'bg-primary-container text-on-primary-container border-primary/25',
        dotClass: 'bg-primary',
      };
    case 'ENDED':
      return {
        label: 'Đã kết thúc',
        badgeClass: 'bg-slate-700 text-white border-slate-700',
        dotClass: 'bg-slate-300',
      };
    case 'CANCELLED':
      return {
        label: 'Đã hủy',
        badgeClass: 'bg-danger-soft text-danger-strong border-danger-border',
        dotClass: 'bg-danger-strong',
      };
    case 'INITIALIZING':
      return {
        label: 'Đang khởi tạo',
        badgeClass: 'bg-amber-soft text-amber-strong border-amber-border',
        dotClass: 'bg-amber animate-pulse',
      };
    default:
      return {
        label: 'Không xác định',
        badgeClass: 'bg-surface-low text-muted border-hairline',
        dotClass: 'bg-muted',
      };
  }
}

/**
 * Mask a user ID for public display, e.g. "usr-***-a1b2".
 * If current user, returns "Bạn".
 */
export function maskBidderId(
  bidderId: string | null | undefined,
  currentUserId?: string | null
): string {
  if (!bidderId) return 'Ẩn danh';
  if (currentUserId && bidderId === currentUserId) {
    return 'Bạn';
  }

  if (bidderId.length <= 8) {
    return `Người dùng #${bidderId}`;
  }

  const prefix = bidderId.slice(0, 4);
  const suffix = bidderId.slice(-4);
  return `${prefix}...${suffix}`;
}

/**
 * Resolves the effective leading bidder ID with strict priority:
 * realtime socket leader > REST auction.leadingBidderId > latest bid fallback.
 */
export function resolveLeadingBidderId(params: {
  socketLatestBidderId?: string | null;
  auctionLeadingBidderId?: string | null;
  latestBidBidderId?: string | null;
}): string | null {
  return (
    params.socketLatestBidderId ??
    params.auctionLeadingBidderId ??
    params.latestBidBidderId ??
    null
  );
}

/**
 * Checks if the current user is leading the auction based on the latest bid.
 */
export function isUserLeadingBidder(
  latestBidderId?: string | null,
  currentUserId?: string | null
): boolean {
  if (!latestBidderId || !currentUserId) return false;
  return latestBidderId === currentUserId;
}

/**
 * Determines whether an auction already has at least one bid using all available
 * signals (REST totalBids count + realtime/server leadingBidderId).
 */
export function resolveAuctionHasBids(params: {
  totalBids?: number;
  latestBidderId?: string | null;
  auctionLeadingBidderId?: string | null;
}): boolean {
  return (
    (params.totalBids ?? 0) > 0 ||
    Boolean(params.latestBidderId) ||
    Boolean(params.auctionLeadingBidderId)
  );
}

/**
 * Calculates the strict minimum bid allowed per backend business logic:
 * - If 0 bids have been placed: min = startingPrice
 * - If >= 1 bids have been placed: min = currentPrice + bidIncrement
 */
export function calculateMinimumBid(
  startingPrice: string,
  currentPrice: string,
  bidIncrement: string,
  hasBids: boolean
): string {
  if (!hasBids) {
    return startingPrice;
  }
  return addVnd(currentPrice, bidIncrement);
}

/**
 * Calculates quick-step target amounts (+1, +2, +5 steps).
 */
export function calculateQuickSteps(
  startingPrice: string,
  currentPrice: string,
  bidIncrement: string,
  hasBids: boolean
): { step1: string; step2: string; step5: string } {
  if (!hasBids) {
    return {
      step1: startingPrice,
      step2: addVnd(startingPrice, multiplyVnd(bidIncrement, 1)),
      step5: addVnd(startingPrice, multiplyVnd(bidIncrement, 4)),
    };
  }
  return {
    step1: addVnd(currentPrice, multiplyVnd(bidIncrement, 1)),
    step2: addVnd(currentPrice, multiplyVnd(bidIncrement, 2)),
    step5: addVnd(currentPrice, multiplyVnd(bidIncrement, 5)),
  };
}

/**
 * Formats a Date object into HTML5 datetime-local input string: YYYY-MM-DDTHH:mm.
 */
export function formatDatetimeLocal(date: Date): string {
  const pad = (n: number) => n.toString().padStart(2, '0');
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

/**
 * Validates auction schedule dates according to backend business rules:
 * - startTime must be >= now (with 30s clock skew tolerance)
 * - endTime must be > startTime
 */
export function validateAuctionTime(
  startTimeInput: string | Date,
  endTimeInput: string | Date,
  referenceNowMs?: number
): { isValid: boolean; error?: string } {
  const nowMs = referenceNowMs ?? Date.now();
  const startMs = new Date(startTimeInput).getTime();
  const endMs = new Date(endTimeInput).getTime();

  if (isNaN(startMs)) {
    return { isValid: false, error: 'Thời gian bắt đầu không hợp lệ.' };
  }
  if (isNaN(endMs)) {
    return { isValid: false, error: 'Thời gian kết thúc không hợp lệ.' };
  }

  // Allow 30 seconds tolerance for user typing / clock skew
  if (startMs < nowMs - 30 * 1000) {
    return {
      isValid: false,
      error: 'Thời gian bắt đầu phải từ thời điểm hiện tại trở đi.',
    };
  }

  if (endMs <= startMs) {
    return {
      isValid: false,
      error: 'Thời gian kết thúc phải diễn ra sau thời gian bắt đầu.',
    };
  }

  return { isValid: true };
}

/**
 * Validates auction prices according to backend CHECK constraints:
 * - startingPrice > 0 (integer VND string)
 * - bidIncrement > 0 (integer VND string)
 */
export function validateAuctionPrices(
  startingPrice: string,
  bidIncrement: string
): { isValid: boolean; error?: string } {
  if (!isValidVnd(startingPrice) || !isPositiveVnd(startingPrice)) {
    return {
      isValid: false,
      error: 'Giá khởi điểm phải là số nguyên VND lớn hơn 0.',
    };
  }

  if (!isValidVnd(bidIncrement) || !isPositiveVnd(bidIncrement)) {
    return {
      isValid: false,
      error: 'Bước giá phải là số nguyên VND lớn hơn 0.',
    };
  }

  return { isValid: true };
}

/**
 * Determines whether the auction should poll status every 2 seconds.
 * Per WEB-AUC-03: Only polls when status is INITIALIZING.
 */
export function shouldPollAuctionStatus(status?: AuctionStatus): boolean {
  return status === 'INITIALIZING';
}
