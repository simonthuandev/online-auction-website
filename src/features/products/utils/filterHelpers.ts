export const PUBLIC_PRODUCT_STATUSES = [
  'READY',
  'RESERVED',
  'IN_AUCTION',
  'SOLD',
] as const;

export type PublicProductStatus = (typeof PUBLIC_PRODUCT_STATUSES)[number];

export const SELLER_PRODUCT_STATUSES = [
  'DRAFT',
  'READY',
  'RESERVED',
  'IN_AUCTION',
  'SOLD',
] as const;

export type SellerProductStatus = (typeof SELLER_PRODUCT_STATUSES)[number];

export interface ParsedProductFilters {
  page: number;
  pageSize: number;
  categoryId?: string;
  status?: PublicProductStatus;
  search?: string;
  sellerId?: string;
}

export interface ParsedSellerProductFilters {
  page: number;
  pageSize: number;
  categoryId?: string;
  status?: SellerProductStatus;
  search?: string;
}

export const DEFAULT_PAGE_SIZE = 12;

function parseProductFilterCommon(searchParams: URLSearchParams): {
  page: number;
  pageSize: number;
  categoryId?: string;
  rawStatus?: string;
  search?: string;
  sellerId?: string;
} {
  const rawPage = searchParams.get('page');
  const parsedPage = rawPage ? parseInt(rawPage, 10) : 1;
  const page = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;

  const rawPageSize = searchParams.get('pageSize');
  const parsedPageSize = rawPageSize ? parseInt(rawPageSize, 10) : DEFAULT_PAGE_SIZE;
  const pageSize =
    Number.isFinite(parsedPageSize) && parsedPageSize >= 1 && parsedPageSize <= 100
      ? parsedPageSize
      : DEFAULT_PAGE_SIZE;

  const rawCategoryId = searchParams.get('categoryId');
  const categoryId =
    rawCategoryId && rawCategoryId.trim() ? rawCategoryId.trim() : undefined;

  const rawStatus = searchParams.get('status')?.trim().toUpperCase();

  const rawSearch = searchParams.get('search');
  const search = rawSearch && rawSearch.trim() ? rawSearch.trim() : undefined;

  const rawSellerId = searchParams.get('sellerId');
  const sellerId =
    rawSellerId && rawSellerId.trim() ? rawSellerId.trim() : undefined;

  return { page, pageSize, categoryId, rawStatus, search, sellerId };
}

/**
 * Parses and sanitizes product list filters from URL query parameters.
 * Guarantees zero crash on malformed inputs and excludes internal statuses (e.g., DRAFT).
 */
export function parseProductFilters(
  searchParams: URLSearchParams
): ParsedProductFilters {
  const { page, pageSize, categoryId, rawStatus, search, sellerId } =
    parseProductFilterCommon(searchParams);
  const status =
    rawStatus && (PUBLIC_PRODUCT_STATUSES as readonly string[]).includes(rawStatus)
      ? (rawStatus as PublicProductStatus)
      : undefined;

  return {
    page,
    pageSize,
    categoryId,
    status,
    search,
    sellerId,
  };
}

/**
 * Parses and sanitizes seller product list filters from URL query parameters.
 * Accepts all 5 seller statuses including DRAFT.
 */
export function parseSellerProductFilters(
  searchParams: URLSearchParams
): ParsedSellerProductFilters {
  const { page, pageSize, categoryId, rawStatus, search } =
    parseProductFilterCommon(searchParams);
  const status =
    rawStatus && (SELLER_PRODUCT_STATUSES as readonly string[]).includes(rawStatus)
      ? (rawStatus as SellerProductStatus)
      : undefined;

  return {
    page,
    pageSize,
    categoryId,
    status,
    search,
  };
}

/**
 * Builds clean URLSearchParams from a filter object.
 * Omits undefined/empty values.
 */
export function buildProductFilterParams(
  filters: Partial<ParsedProductFilters | ParsedSellerProductFilters>
): URLSearchParams {
  const params = new URLSearchParams();

  if (filters.page && filters.page > 1) {
    params.set('page', String(filters.page));
  }
  if (filters.pageSize && filters.pageSize !== DEFAULT_PAGE_SIZE) {
    params.set('pageSize', String(filters.pageSize));
  }
  if (filters.categoryId) {
    params.set('categoryId', filters.categoryId);
  }
  if (filters.status) {
    params.set('status', filters.status);
  }
  if (filters.search && filters.search.trim()) {
    params.set('search', filters.search.trim());
  }
  if ('sellerId' in filters && filters.sellerId && filters.sellerId.trim()) {
    params.set('sellerId', filters.sellerId.trim());
  }

  return params;
}

/**
 * Builds clean URLSearchParams for seller product filters.
 */
export function buildSellerProductFilterParams(
  filters: Partial<ParsedSellerProductFilters>
): URLSearchParams {
  return buildProductFilterParams(filters);
}
