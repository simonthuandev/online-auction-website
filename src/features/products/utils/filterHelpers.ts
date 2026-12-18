import type { ProductListParams, ProductSortOption } from '../../../api/product.api.ts';
import type { ProductCondition } from '../../../contracts/api.generated.ts';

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

export const PRODUCT_SORT_OPTIONS: ReadonlyArray<{
  value: ProductSortOption;
  label: string;
}> = [
  { value: 'newest', label: 'Sắp xếp: Mới nhất' },
  { value: 'oldest', label: 'Sắp xếp: Cũ nhất' },
  { value: 'title_asc', label: 'Sắp xếp: Tên A → Z' },
  { value: 'title_desc', label: 'Sắp xếp: Tên Z → A' },
];

export const PRODUCT_CONDITION_VALUES = ['NEW', 'LIKE_NEW', 'USED'] as const;

export interface ParsedProductFilters {
  page: number;
  pageSize: number;
  categoryId?: string;
  status?: PublicProductStatus;
  statuses: PublicProductStatus[];
  condition?: ProductCondition;
  hasAppraisal?: boolean;
  sort: ProductSortOption;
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
 * Supports multi-status comma-separated lists, condition, hasAppraisal, sort, and excludes DRAFT.
 */
export function parseProductFilters(
  searchParams: URLSearchParams
): ParsedProductFilters {
  const { page, pageSize, categoryId, rawStatus, search, sellerId } =
    parseProductFilterCommon(searchParams);

  const statuses: PublicProductStatus[] = rawStatus
    ? Array.from(
        new Set(
          rawStatus
            .split(',')
            .map((s) => s.trim())
            .filter((s): s is PublicProductStatus =>
              (PUBLIC_PRODUCT_STATUSES as readonly string[]).includes(s)
            )
        )
      )
    : [];

  const status = statuses.length === 1 ? statuses[0] : undefined;

  const rawCondition = searchParams.get('condition')?.trim().toUpperCase();
  const condition =
    rawCondition &&
    (PRODUCT_CONDITION_VALUES as readonly string[]).includes(rawCondition)
      ? (rawCondition as ProductCondition)
      : undefined;

  const rawAppraisal = searchParams.get('hasAppraisal')?.trim().toLowerCase();
  const hasAppraisal = rawAppraisal === 'true' ? true : undefined;

  const rawSort = searchParams.get('sort')?.trim();
  const sort: ProductSortOption = PRODUCT_SORT_OPTIONS.some(
    (opt) => opt.value === rawSort
  )
    ? (rawSort as ProductSortOption)
    : 'newest';

  return {
    page,
    pageSize,
    categoryId,
    status,
    statuses,
    condition,
    hasAppraisal,
    sort,
    search,
    sellerId,
  };
}

/**
 * Converts parsed UI product filters into clean backend ProductListParams.
 */
export function toProductApiParams(
  filters: ParsedProductFilters
): ProductListParams {
  const statusStr =
    filters.statuses.length > 0
      ? filters.statuses.join(',')
      : filters.status;

  return {
    page: filters.page,
    pageSize: filters.pageSize,
    ...(filters.categoryId ? { categoryId: filters.categoryId } : {}),
    ...(statusStr ? { status: statusStr } : {}),
    ...(filters.condition ? { condition: filters.condition } : {}),
    ...(filters.hasAppraisal ? { hasAppraisal: true } : {}),
    ...(filters.sort && filters.sort !== 'newest' ? { sort: filters.sort } : {}),
    ...(filters.search ? { search: filters.search } : {}),
    ...(filters.sellerId ? { sellerId: filters.sellerId } : {}),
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
 * Omits undefined/empty/default values.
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
  if ('statuses' in filters && filters.statuses && filters.statuses.length > 0) {
    params.set('status', filters.statuses.join(','));
  } else if (filters.status) {
    params.set('status', filters.status);
  }
  if ('condition' in filters && filters.condition) {
    params.set('condition', filters.condition);
  }
  if ('hasAppraisal' in filters && filters.hasAppraisal) {
    params.set('hasAppraisal', 'true');
  }
  if ('sort' in filters && filters.sort && filters.sort !== 'newest') {
    params.set('sort', filters.sort);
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
