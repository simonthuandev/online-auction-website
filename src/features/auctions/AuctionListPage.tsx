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

  const categories = useMemo(() => categoryData?.items ?? [], [categoryData]);
  const categoryNameById = useMemo(
    () => new Map(categories.map((cat) => [cat.id, cat.name])),
    [categories]
  );
  const auctions = auctionPage?.items ?? [];
  const total = auctionPage?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / filters.pageSize));
  const currentPage = Math.min(filters.page, totalPages);

  return (
    <div className="space-y-6 pb-12">
      {/* Row 1: Editorial Header (Title & Description + Total Count Pill) */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-hairline">
        <div className="space-y-2 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.02em] text-ink leading-tight">
              Sàn Đấu Giá Trực Tuyến
            </h1>
            {!isLoading && !isError && (
              <span className="inline-flex items-center px-3 py-1 rounded-full bg-primary text-white text-xs sm:text-sm font-bold shadow-xs">
                <span className="num">{total}</span>&nbsp;phiên
              </span>
            )}
          </div>
          <p className="text-sm sm:text-base text-muted leading-relaxed">
            Theo dõi thời gian đếm ngược theo thời gian thực, lọc nhanh theo
            danh mục, khoảng giá và tham gia trả giá minh bạch.
          </p>
        </div>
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
              <AuctionCard
                key={auction.id}
                auction={auction}
                categoryName={
                  auction.categoryId
                    ? categoryNameById.get(auction.categoryId)
                    : undefined
                }
              />
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-6 border-t border-hairline text-sm">
              <span className="text-sm text-muted">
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
                            <span className="px-2 text-muted text-sm">…</span>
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
  );
};
