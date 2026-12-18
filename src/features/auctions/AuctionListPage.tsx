import React, { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuctions } from './hooks/useAuctions';
import { useCategories } from '@/features/products/hooks/useProducts';
import {
  buildAuctionFilterParams,
  parseAuctionFilters,
  toAuctionApiParams,
  type AuctionFilterState,
} from './utils/auctionHelpers';
import { AuctionCard } from './components/AuctionCard';
import { AuctionFilters } from './components/AuctionFilters';
import { EmptyState, ErrorState, SkeletonCard } from '@/components/common';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export const AuctionListPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const filters = parseAuctionFilters(searchParams);
  const apiParams = useMemo(() => toAuctionApiParams(filters), [filters]);

  const { data: categoryData, isLoading: isLoadingCategories } = useCategories({
    page: 1,
    pageSize: 100,
  });

  const {
    data: auctionPage,
    isLoading,
    isError,
    error,
    refetch,
    isPlaceholderData,
  } = useAuctions(apiParams);

  const handleFilterChange = useCallback(
    (updates: Partial<AuctionFilterState>) => {
      const nextParams = buildAuctionFilterParams({
        ...filters,
        ...updates,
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
      const nextParams = buildAuctionFilterParams({
        ...filters,
        page: newPage,
      });
      setSearchParams(nextParams);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [filters, setSearchParams]
  );

  const categories = categoryData?.items ?? [];
  const auctions = auctionPage?.items ?? [];
  const total = auctionPage?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / filters.pageSize));
  const currentPage = Math.min(filters.page, totalPages);

  return (
    <div className="space-y-6 pb-12">
      {/* Row 1: Editorial Header (Title & Description + Total Count) */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-hairline">
        <div className="space-y-1.5 max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted">
            Sàn đấu giá trực tuyến
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-ink">
            Sàn Đấu Giá Trực Tuyến
          </h1>
          <p className="text-xs sm:text-sm text-muted leading-relaxed">
            Theo dõi thời gian đếm ngược theo thời gian thực, lọc nhanh theo
            danh mục, khoảng giá và tham gia trả giá minh bạch.
          </p>
        </div>

        {!isLoading && !isError && (
          <div className="text-sm text-muted shrink-0">
            Tổng cộng:{' '}
            <span className="num font-semibold text-ink">{total}</span> phiên
          </div>
        )}
      </div>

      {/* Row 2 & 3: Status Tabs + Search / Category / Sort / Price Range */}
      <AuctionFilters
        categories={categories}
        isLoadingCategories={isLoadingCategories}
        filters={filters}
        onFilterChange={handleFilterChange}
        onResetFilters={handleResetFilters}
      />

      {/* Row 4: Auction Grid & Pagination */}
      {isLoading ? (
        <div
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5"
          role="status"
          aria-label="Đang nạp danh sách phiên đấu giá"
        >
          {Array.from({ length: 8 }).map((_, idx) => (
            <SkeletonCard key={idx} />
          ))}
        </div>
      ) : isError ? (
        <ErrorState
          title="Không thể tải danh sách phiên đấu giá"
          error={error}
          onRetry={() => void refetch()}
        />
      ) : auctions.length === 0 ? (
        <EmptyState
          title="Không có phiên đấu giá phù hợp"
          description="Hiện tại không tìm thấy phiên đấu giá nào khớp với bộ lọc hoặc khoảng giá của bạn."
          actionText={
            filters.status ||
            filters.search ||
            filters.categoryId ||
            filters.minPrice ||
            filters.maxPrice
              ? 'Xóa tất cả bộ lọc'
              : undefined
          }
          onAction={handleResetFilters}
        />
      ) : (
        <div className="space-y-8">
          <div
            className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 transition-opacity duration-150 ${
              isPlaceholderData ? 'opacity-60' : 'opacity-100'
            }`}
          >
            {auctions.map((auction) => (
              <AuctionCard key={auction.id} auction={auction} />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-6 border-t border-hairline text-sm">
              <span className="text-xs text-muted">
                Trang{' '}
                <span className="num font-semibold text-ink">{currentPage}</span>{' '}
                / <span className="num font-semibold text-ink">{totalPages}</span>{' '}
                (tổng <span className="num font-semibold text-ink">{total}</span>{' '}
                phiên)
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
