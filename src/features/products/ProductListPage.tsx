import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { ProductSortOption } from '@/api/product.api';
import type { ProductCondition } from '@/contracts/api.generated';
import { useCategories, useProducts } from './hooks/useProducts';
import { usePublicUser } from '@/features/auth/hooks/usePublicUser';
import {
  PRODUCT_SORT_OPTIONS,
  buildProductFilterParams,
  parseProductFilters,
  toProductApiParams,
  type ParsedProductFilters,
  type PublicProductStatus,
} from './utils/filterHelpers';
import { ProductCard } from './components/ProductCard';
import { ProductFiltersSidebar } from './components/ProductFiltersSidebar';
import {
  AppSelect,
  EmptyState,
  ErrorState,
  SkeletonCard,
  getStatusMeta,
} from '@/components/common';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Search,
  Store,
  X,
} from 'lucide-react';

const CONDITION_LABELS: Record<ProductCondition, string> = {
  NEW: 'Mới 100%',
  LIKE_NEW: 'Như mới (99%)',
  USED: 'Đã qua sử dụng',
};

export const ProductListPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const filters = parseProductFilters(searchParams);
  const apiParams = useMemo(() => toProductApiParams(filters), [filters]);
  const { data: sellerProfile } = usePublicUser(filters.sellerId);

  const [localSearch, setLocalSearch] = useState(filters.search ?? '');
  const [prevSearch, setPrevSearch] = useState(filters.search ?? '');
  if ((filters.search ?? '') !== prevSearch) {
    setPrevSearch(filters.search ?? '');
    setLocalSearch(filters.search ?? '');
  }

  const { data: categoryData, isLoading: isLoadingCategories } = useCategories({
    page: 1,
    pageSize: 100,
  });

  const {
    data: productPage,
    isLoading,
    isError,
    error,
    refetch,
    isPlaceholderData,
  } = useProducts(apiParams);

  const applyFilterUpdates = useCallback(
    (updates: Partial<ParsedProductFilters>) => {
      const nextParams = buildProductFilterParams({
        ...filters,
        ...updates,
        page: 1,
      });
      setSearchParams(nextParams);
    },
    [filters, setSearchParams]
  );

  // Debounce search input -> URL param
  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = localSearch.trim();
      const current = (filters.search ?? '').trim();
      if (trimmed !== current) {
        applyFilterUpdates({ search: trimmed || undefined });
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [localSearch, filters.search, applyFilterUpdates]);

  const handleResetFilters = useCallback(() => {
    setLocalSearch('');
    setSearchParams(new URLSearchParams());
  }, [setSearchParams]);

  const handleToggleStatus = useCallback(
    (status: PublicProductStatus) => {
      const exists = filters.statuses.includes(status);
      const nextStatuses = exists
        ? filters.statuses.filter((s) => s !== status)
        : [...filters.statuses, status];
      applyFilterUpdates({
        statuses: nextStatuses,
        status: nextStatuses.length === 1 ? nextStatuses[0] : undefined,
      });
    },
    [filters.statuses, applyFilterUpdates]
  );

  const handlePageChange = useCallback(
    (newPage: number) => {
      const nextParams = buildProductFilterParams({
        ...filters,
        page: newPage,
      });
      setSearchParams(nextParams);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [filters, setSearchParams]
  );

  const categories = categoryData?.items ?? [];
  const products = productPage?.items ?? [];
  const total = productPage?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / filters.pageSize));
  const currentPage = Math.min(filters.page, totalPages);

  const sortOptions = useMemo(
    () => PRODUCT_SORT_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
    []
  );

  const activeFilterCount =
    (filters.categoryId ? 1 : 0) +
    filters.statuses.length +
    (filters.condition ? 1 : 0) +
    (filters.hasAppraisal ? 1 : 0) +
    (filters.search ? 1 : 0) +
    (filters.sellerId ? 1 : 0);

  return (
    <div className="space-y-6 sm:space-y-8 pb-12">
      {/* Top 2-Column Editorial Header (Title/Description left, Search + Sort right) */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5 pb-6 border-b border-hairline">
        <div className="space-y-2 max-w-2xl">
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-primary-container text-on-primary-container text-xs font-bold uppercase tracking-wider">
            Kho sản phẩm công khai
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.02em] text-ink leading-tight">
            Kho Sản Phẩm &amp; Vật Phẩm Đấu Giá
          </h1>
          <p className="text-sm sm:text-base text-muted leading-relaxed">
            Khám phá các vật phẩm sẵn sàng lên sàn, đang được đấu giá hoặc đã
            chốt phiên trên AuctionHub.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto">
          {/* Search box */}
          <div className="relative w-full sm:w-80">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted">
              <Search className="h-4 w-4 stroke-[1.75]" />
            </div>
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Tìm theo tên hoặc mô tả sản phẩm..."
              className="block w-full h-11 pl-10 pr-10 text-sm rounded-xl border border-hairline bg-surface-low text-ink placeholder:text-subtle focus:bg-surface focus:border-primary outline-none transition-colors"
              aria-label="Tìm kiếm sản phẩm"
            />
            {localSearch && (
              <button
                type="button"
                onClick={() => {
                  setLocalSearch('');
                  applyFilterUpdates({ search: undefined });
                }}
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-muted hover:text-ink transition-colors"
                aria-label="Xóa từ khóa tìm kiếm"
              >
                <X className="h-4 w-4 stroke-[1.75]" />
              </button>
            )}
          </div>

          {/* Sort dropdown */}
          <div className="w-full sm:w-56 shrink-0">
            <AppSelect
              value={filters.sort}
              onChange={(val) =>
                applyFilterUpdates({ sort: val as ProductSortOption })
              }
              options={sortOptions}
              prefixIcon={<ArrowUpDown className="h-4 w-4 stroke-[1.75]" />}
              ariaLabel="Sắp xếp sản phẩm"
              triggerClassName="h-11 bg-surface text-sm rounded-xl"
            />
          </div>
        </div>
      </div>

      {/* Main 2-Column Body: Sidebar (left) + Products Grid & Pagination (right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-3 lg:sticky lg:top-20">
          <ProductFiltersSidebar
            categories={categories}
            selectedCategoryId={filters.categoryId}
            selectedStatuses={filters.statuses}
            selectedCondition={filters.condition}
            hasAppraisal={Boolean(filters.hasAppraisal)}
            isLoadingCategories={isLoadingCategories}
            onCategoryChange={(categoryId) =>
              applyFilterUpdates({ categoryId })
            }
            onToggleStatus={handleToggleStatus}
            onConditionChange={(condition) =>
              applyFilterUpdates({ condition })
            }
            onToggleHasAppraisal={() =>
              applyFilterUpdates({
                hasAppraisal: filters.hasAppraisal ? undefined : true,
              })
            }
            onResetFilters={handleResetFilters}
            activeFilterCount={activeFilterCount}
          />
        </div>

        <div className="lg:col-span-9 space-y-5">
          {/* Active Filter Pills & Result Count */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-surface border border-hairline rounded-xl shadow-xs px-4 py-3 text-xs sm:text-sm">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              {activeFilterCount === 0 ? (
                <span className="text-muted">
                  Đang hiển thị toàn bộ vật phẩm công khai
                </span>
              ) : (
                <>
                  <span className="text-muted font-medium">Đang áp dụng:</span>

                  {filters.sellerId && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-primary-container text-on-primary-container rounded-full font-medium">
                      <Store className="h-3.5 w-3.5 text-primary stroke-[1.75]" />
                      <span>
                        Gian hàng:{' '}
                        {sellerProfile?.name ||
                          `#${filters.sellerId.slice(0, 8)}`}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          applyFilterUpdates({ sellerId: undefined })
                        }
                        aria-label="Bỏ lọc gian hàng"
                        className="text-on-primary-container/70 hover:text-ink"
                      >
                        <X className="h-3.5 w-3.5 stroke-[1.75]" />
                      </button>
                    </span>
                  )}

                  {filters.categoryId && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-surface-container text-on-primary-container rounded-full font-medium">
                      <span>
                        Danh mục:{' '}
                        {categories.find((c) => c.id === filters.categoryId)
                          ?.name || 'Đã chọn'}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          applyFilterUpdates({ categoryId: undefined })
                        }
                        aria-label="Bỏ lọc danh mục"
                        className="text-on-primary-container/70 hover:text-ink"
                      >
                        <X className="h-3.5 w-3.5 stroke-[1.75]" />
                      </button>
                    </span>
                  )}

                  {filters.statuses.map((st) => (
                    <span
                      key={st}
                      className="inline-flex items-center gap-1.5 px-3 py-1 bg-surface-container text-on-primary-container rounded-full font-medium"
                    >
                      <span>{getStatusMeta('product', st).label}</span>
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(st)}
                        aria-label={`Bỏ lọc ${st}`}
                        className="text-on-primary-container/70 hover:text-ink"
                      >
                        <X className="h-3.5 w-3.5 stroke-[1.75]" />
                      </button>
                    </span>
                  ))}

                  {filters.condition && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-surface-container text-on-primary-container rounded-full font-medium">
                      <span>{CONDITION_LABELS[filters.condition]}</span>
                      <button
                        type="button"
                        onClick={() =>
                          applyFilterUpdates({ condition: undefined })
                        }
                        aria-label="Bỏ lọc tình trạng"
                        className="text-on-primary-container/70 hover:text-ink"
                      >
                        <X className="h-3.5 w-3.5 stroke-[1.75]" />
                      </button>
                    </span>
                  )}

                  {filters.hasAppraisal && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-soft text-emerald-strong rounded-full font-medium border border-emerald-border">
                      <span>Có biên bản thẩm định</span>
                      <button
                        type="button"
                        onClick={() =>
                          applyFilterUpdates({ hasAppraisal: undefined })
                        }
                        aria-label="Bỏ lọc biên bản thẩm định"
                        className="hover:text-ink"
                      >
                        <X className="h-3.5 w-3.5 stroke-[1.75]" />
                      </button>
                    </span>
                  )}

                  {filters.search && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-surface-container text-on-primary-container rounded-full font-medium">
                      <span>&ldquo;{filters.search}&rdquo;</span>
                      <button
                        type="button"
                        onClick={() => {
                          setLocalSearch('');
                          applyFilterUpdates({ search: undefined });
                        }}
                        aria-label="Bỏ lọc từ khóa"
                        className="text-on-primary-container/70 hover:text-ink"
                      >
                        <X className="h-3.5 w-3.5 stroke-[1.75]" />
                      </button>
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="font-semibold text-primary hover:underline ml-1"
                  >
                    Xóa tất cả
                  </button>
                </>
              )}
            </div>

            {!isLoading && !isError && (
              <span className="text-muted shrink-0">
                Hiển thị{' '}
                <strong className="num text-ink">{products.length}</strong> trên{' '}
                <strong className="num text-ink">{total}</strong> sản phẩm
              </span>
            )}
          </div>

          {/* Product Grid / States */}
          {isLoading ? (
            <div
              className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5"
              role="status"
              aria-label="Đang nạp danh sách sản phẩm"
            >
              {Array.from({ length: 6 }).map((_, idx) => (
                <SkeletonCard key={idx} />
              ))}
            </div>
          ) : isError ? (
            <ErrorState
              title="Không thể tải danh sách sản phẩm"
              error={error}
              onRetry={() => void refetch()}
            />
          ) : products.length === 0 ? (
            <EmptyState
              title="Không có sản phẩm phù hợp"
              description="Rất tiếc, không tìm thấy sản phẩm nào khớp với bộ lọc hiện tại."
              actionText={
                activeFilterCount > 0 ? 'Xóa tất cả bộ lọc' : undefined
              }
              onAction={handleResetFilters}
            />
          ) : (
            <div className="space-y-8">
              <div
                className={`grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5 transition-opacity duration-150 ${
                  isPlaceholderData ? 'opacity-60' : 'opacity-100'
                }`}
              >
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-6 border-t border-hairline text-sm">
                  <span className="text-sm text-muted">
                    Trang{' '}
                    <span className="num font-semibold text-ink">
                      {currentPage}
                    </span>{' '}
                    /{' '}
                    <span className="num font-semibold text-ink">
                      {totalPages}
                    </span>{' '}
                    (tổng{' '}
                    <span className="num font-semibold text-ink">{total}</span>{' '}
                    sản phẩm)
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handlePageChange(currentPage - 1)}
                      disabled={currentPage <= 1 || isPlaceholderData}
                      className="h-10 px-3.5 inline-flex items-center gap-1 text-sm font-medium rounded-lg border border-outline bg-surface text-ink hover:border-primary disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                      aria-label="Trang trước"
                    >
                      <ChevronLeft className="h-4 w-4 stroke-[1.75]" />
                      <span>Trang trước</span>
                    </button>

                    <div className="flex items-center gap-1.5">
                      {Array.from({ length: totalPages }, (_, i) => i + 1)
                        .filter(
                          (p) =>
                            p === 1 ||
                            p === totalPages ||
                            Math.abs(p - currentPage) <= 1
                        )
                        .map((p, idx, arr) => {
                          const showEllipsis = idx > 0 && p - arr[idx - 1] > 1;
                          return (
                            <React.Fragment key={p}>
                              {showEllipsis && (
                                <span className="px-2 text-muted text-sm">
                                  …
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => handlePageChange(p)}
                                disabled={isPlaceholderData}
                                className={`num min-w-10 h-10 flex items-center justify-center text-sm rounded-lg transition-colors ${
                                  p === currentPage
                                    ? 'bg-primary text-white font-bold shadow-xs'
                                    : 'bg-surface border border-hairline text-ink hover:border-primary'
                                }`}
                              >
                                {p}
                              </button>
                            </React.Fragment>
                          );
                        })}
                    </div>

                    <button
                      type="button"
                      onClick={() => handlePageChange(currentPage + 1)}
                      disabled={currentPage >= totalPages || isPlaceholderData}
                      className="h-10 px-3.5 inline-flex items-center gap-1 text-sm font-medium rounded-lg border border-outline bg-surface text-ink hover:border-primary disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                      aria-label="Trang sau"
                    >
                      <span>Trang sau</span>
                      <ChevronRight className="h-4 w-4 stroke-[1.75]" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
