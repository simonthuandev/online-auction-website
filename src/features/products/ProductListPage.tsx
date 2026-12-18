import React, { useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useCategories, useProducts } from './hooks/useProducts';
import { usePublicUser } from '@/features/auth/hooks/usePublicUser';
import {
  buildProductFilterParams,
  parseProductFilters,
  type PublicProductStatus,
} from './utils/filterHelpers';
import { ProductCard } from './components/ProductCard';
import { ProductFilters } from './components/ProductFilters';
import { EmptyState, ErrorState, SkeletonCard } from '@/components/common';
import { ChevronLeft, ChevronRight, Store, X } from 'lucide-react';

export const ProductListPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const filters = parseProductFilters(searchParams);
  const { data: sellerProfile } = usePublicUser(filters.sellerId);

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
  } = useProducts(filters);

  const handleFilterChange = useCallback(
    (newFilters: {
      categoryId?: string;
      status?: PublicProductStatus;
      search?: string;
    }) => {
      const nextParams = buildProductFilterParams({
        ...filters,
        ...newFilters,
        page: 1,
      });
      setSearchParams(nextParams);
    },
    [filters, setSearchParams]
  );

  const handleResetFilters = useCallback(() => {
    setSearchParams(new URLSearchParams());
  }, [setSearchParams]);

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

  return (
    <div className="space-y-6 sm:space-y-8 pb-12">
      {/* Editorial Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-hairline">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-muted mb-1">
            Kho sản phẩm công khai
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-ink">
            Danh mục sản phẩm
          </h1>
        </div>

        {!isLoading && !isError && (
          <div className="text-sm text-muted">
            Tổng cộng:{' '}
            <span className="num font-semibold text-ink">{total}</span> sản phẩm
          </div>
        )}
      </div>

      {/* Filter Toolbar */}
      <ProductFilters
        categories={categories}
        selectedCategoryId={filters.categoryId}
        selectedStatus={filters.status}
        searchQuery={filters.search}
        onFilterChange={handleFilterChange}
        onResetFilters={handleResetFilters}
        isLoadingCategories={isLoadingCategories}
      />

      {filters.sellerId && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-lg bg-stone border border-hairline text-xs">
          <div className="flex items-center gap-2 text-ink">
            <Store className="h-4 w-4 text-vermilion stroke-[1.5]" />
            <span>
              Đang xem gian hàng của:{' '}
              <strong>
                {sellerProfile?.name || `#${filters.sellerId.slice(0, 8)}`}
              </strong>
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              const nextParams = buildProductFilterParams({
                ...filters,
                sellerId: undefined,
                page: 1,
              });
              setSearchParams(nextParams);
            }}
            className="inline-flex items-center gap-1 font-semibold text-muted hover:text-vermilion transition-colors"
          >
            <X className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>Xem toàn sàn</span>
          </button>
        </div>
      )}

      {/* Main Content */}
      {isLoading ? (
        <div
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5"
          role="status"
          aria-label="Đang nạp danh sách sản phẩm"
        >
          {Array.from({ length: 8 }).map((_, idx) => (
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
          description="Rất tiếc, không tìm thấy sản phẩm nào khớp với bộ lọc tìm kiếm hiện tại của bạn."
          actionText={
            filters.categoryId ||
            filters.status ||
            filters.search ||
            filters.sellerId
              ? 'Xóa tất cả bộ lọc'
              : undefined
          }
          onAction={handleResetFilters}
        />
      ) : (
        <div className="space-y-8">
          <div
            className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 transition-opacity duration-150 ${
              isPlaceholderData ? 'opacity-60' : 'opacity-100'
            }`}
          >
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-6 border-t border-hairline text-sm">
              <span className="text-xs text-muted">
                Trang{' '}
                <span className="num font-semibold text-ink">{currentPage}</span>{' '}
                / <span className="num font-semibold text-ink">{totalPages}</span>{' '}
                (tổng <span className="num font-semibold text-ink">{total}</span>{' '}
                sản phẩm)
              </span>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage <= 1 || isPlaceholderData}
                  className="h-9 px-3 inline-flex items-center gap-1 text-xs font-medium rounded-lg border border-hairline bg-surface text-ink hover:border-ink disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  aria-label="Trang trước"
                >
                  <ChevronLeft className="h-4 w-4 stroke-[1.5]" />
                  <span>Trang trước</span>
                </button>

                <div className="flex items-center gap-1">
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
                            <span className="px-2 text-muted text-xs">…</span>
                          )}
                          <button
                            type="button"
                            onClick={() => handlePageChange(p)}
                            disabled={isPlaceholderData}
                            className={`num min-w-9 h-9 flex items-center justify-center text-xs rounded-lg transition-colors ${
                              p === currentPage
                                ? 'bg-ink text-white font-semibold'
                                : 'bg-surface border border-hairline text-ink hover:border-ink'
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
                  className="h-9 px-3 inline-flex items-center gap-1 text-xs font-medium rounded-lg border border-hairline bg-surface text-ink hover:border-ink disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  aria-label="Trang sau"
                >
                  <span>Trang sau</span>
                  <ChevronRight className="h-4 w-4 stroke-[1.5]" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
