import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useSellerAuctions } from '../hooks/useAuctions';
import {
  SELLER_AUCTION_STATUSES,
  buildSellerAuctionFilterParams,
  parseSellerAuctionFilters,
  type SellerAuctionStatus,
} from '../utils/auctionHelpers';
import { AuctionStatusBadge } from '../components/AuctionStatusBadge';
import { CountdownTimer } from '../components/CountdownTimer';
import {
  AppImage,
  EmptyState,
  ErrorState,
  Skeleton,
  getStatusMeta,
} from '@/components/common';
import { formatVnd } from '@/lib/money';
import { formatLocalTime } from '@/lib/time';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  Gavel,
  Plus,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';

export const SellerAuctionsPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const filters = parseSellerAuctionFilters(searchParams);

  const [localSearch, setLocalSearch] = useState(filters.search ?? '');
  const [prevSearchQuery, setPrevSearchQuery] = useState(filters.search ?? '');

  if ((filters.search ?? '') !== prevSearchQuery) {
    setPrevSearchQuery(filters.search ?? '');
    setLocalSearch(filters.search ?? '');
  }

  const {
    data: auctionPage,
    isLoading,
    isError,
    error,
    refetch,
    isPlaceholderData,
  } = useSellerAuctions(filters);

  const updateFilters = useCallback(
    (updates: {
      status?: SellerAuctionStatus;
      search?: string;
      page?: number;
    }) => {
      const nextParams = buildSellerAuctionFilterParams({
        ...filters,
        ...updates,
        page: updates.page ?? 1,
      });
      setSearchParams(nextParams);
    },
    [filters, setSearchParams]
  );

  useEffect(() => {
    const handler = setTimeout(() => {
      const trimmed = localSearch.trim();
      const currentTrimmed = (filters.search ?? '').trim();
      if (trimmed !== currentTrimmed) {
        updateFilters({ search: trimmed || undefined, page: 1 });
      }
    }, 350);

    return () => clearTimeout(handler);
  }, [localSearch, filters.search, updateFilters]);

  const handleResetFilters = useCallback(() => {
    setLocalSearch('');
    setSearchParams(new URLSearchParams());
  }, [setSearchParams]);

  const handlePageChange = useCallback(
    (newPage: number) => {
      const nextParams = buildSellerAuctionFilterParams({
        ...filters,
        page: newPage,
      });
      setSearchParams(nextParams);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [filters, setSearchParams]
  );

  const auctions = auctionPage?.items ?? [];
  const total = auctionPage?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / filters.pageSize));
  const currentPage = Math.min(filters.page, totalPages);
  const hasActiveFilters = Boolean(filters.status || filters.search);

  return (
    <div className="space-y-6 pb-12">
      {/* Editorial Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-hairline">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-muted mb-1">
            Kênh người bán
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-ink">
            Phiên đấu giá của tôi
          </h1>
          <p className="text-sm text-muted mt-1">
            Theo dõi tất cả phiên đấu giá bạn đã mở, bao gồm phiên đang khởi
            tạo và phiên đã hủy.
          </p>
        </div>

        <Link
          to="/seller/auctions/new"
          className="h-10 sm:h-11 px-5 rounded-xl bg-primary hover:bg-primary-hover text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
        >
          <Plus className="h-4 w-4 stroke-[1.75]" />
          <span>Tạo phiên đấu giá mới</span>
        </Link>
      </div>

      {/* Seller Dashboard Tabs */}
      <nav
        aria-label="Điều hướng kênh người bán"
        className="flex items-center gap-2 border-b border-hairline pb-3 overflow-x-auto"
      >
        <Link
          to="/seller/products"
          className="h-10 px-4 rounded-xl border border-hairline bg-surface hover:border-ink/40 text-ink text-sm font-medium inline-flex items-center transition-colors whitespace-nowrap"
        >
          Sản phẩm của tôi
        </Link>
        <Link
          to="/seller/auctions"
          className="h-10 px-4 rounded-xl bg-primary text-white text-sm font-semibold inline-flex items-center whitespace-nowrap"
        >
          Phiên đấu giá của tôi
        </Link>
      </nav>

      {/* Filter Toolbar */}
      <div className="bg-surface border border-hairline rounded-2xl p-5 space-y-4">
        <div
          className="flex items-center gap-2 overflow-x-auto pb-1"
          role="tablist"
          aria-label="Lọc trạng thái phiên đấu giá của tôi"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!filters.status}
            onClick={() => updateFilters({ status: undefined, page: 1 })}
            className={`h-9 px-4 rounded-xl text-sm whitespace-nowrap transition-colors ${
              !filters.status
                ? 'bg-primary text-white font-semibold'
                : 'bg-surface-low border border-hairline text-ink hover:border-ink/40 font-medium'
            }`}
          >
            Tất cả
          </button>
          {SELLER_AUCTION_STATUSES.map((status) => {
            const isSelected = filters.status === status;
            return (
              <button
                key={status}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => updateFilters({ status, page: 1 })}
                className={`h-9 px-4 rounded-xl text-sm whitespace-nowrap transition-colors ${
                  isSelected
                    ? 'bg-primary text-white font-semibold'
                    : 'bg-surface-low border border-hairline text-ink hover:border-ink/40 font-medium'
                }`}
              >
                {getStatusMeta('auction', status).label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 sm:max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted pointer-events-none stroke-[1.5]" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Tìm theo tên sản phẩm đấu giá..."
              aria-label="Tìm phiên đấu giá của tôi"
              className="block w-full h-10 pl-9 pr-9 text-sm rounded-lg border border-hairline bg-canvas text-ink placeholder:text-muted focus:bg-surface focus:border-ink outline-none transition-colors"
            />
            {localSearch && (
              <button
                type="button"
                onClick={() => {
                  setLocalSearch('');
                  updateFilters({ search: undefined, page: 1 });
                }}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink transition-colors"
              >
                <X className="h-4 w-4 stroke-[1.5]" />
              </button>
            )}
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3">
            {!isLoading && !isError && (
              <span className="text-xs text-muted whitespace-nowrap">
                <span className="num font-semibold text-ink">{total}</span>{' '}
                phiên đấu giá
              </span>
            )}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-sm font-semibold text-primary hover:underline whitespace-nowrap"
              >
                Xóa bộ lọc
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Loading Skeleton */}
      {isLoading ? (
        <div
          className="bg-surface border border-hairline rounded-2xl divide-y divide-hairline"
          role="status"
          aria-label="Đang tải danh sách phiên đấu giá"
        >
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="p-4 flex items-center gap-4">
              <Skeleton className="h-20 w-24 rounded-xl shrink-0" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3 w-1/3" />
              </div>
            </div>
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
          title={
            hasActiveFilters
              ? 'Không có phiên đấu giá phù hợp'
              : 'Bạn chưa có phiên đấu giá nào'
          }
          description={
            hasActiveFilters
              ? 'Không tìm thấy phiên đấu giá nào khớp với bộ lọc hiện tại.'
              : 'Hãy chọn một sản phẩm ở trạng thái Sẵn sàng và mở phiên đấu giá đầu tiên.'
          }
          actionText={
            hasActiveFilters ? 'Xóa bộ lọc' : 'Tạo phiên đấu giá mới'
          }
          onAction={() => {
            if (hasActiveFilters) {
              handleResetFilters();
            } else {
              navigate('/seller/auctions/new');
            }
          }}
        />
      ) : (
        <div className="space-y-6">
          <div
            className={`bg-surface border border-hairline rounded-2xl divide-y divide-hairline overflow-hidden transition-opacity duration-150 ${
              isPlaceholderData ? 'opacity-60' : 'opacity-100'
            }`}
          >
            {auctions.map((auction) => {
              const isPending = auction.status === 'PENDING';
              const isActive = auction.status === 'ACTIVE';
              const isEnded = auction.status === 'ENDED';
              const isCancelled = auction.status === 'CANCELLED';
              const isInitializing = auction.status === 'INITIALIZING';
              const displayPrice = isEnded
                ? (auction.finalPrice ?? auction.currentPrice ?? '0')
                : (auction.currentPrice ?? '0');

              return (
                <div
                  key={auction.id}
                  className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-surface-low/60 transition-colors"
                >
                  <div className="flex items-start gap-4 min-w-0">
                    <Link
                      to={`/auctions/${auction.id}`}
                      className="h-20 w-24 rounded-xl bg-surface-low border border-hairline overflow-hidden shrink-0 block"
                      tabIndex={-1}
                    >
                      <AppImage
                        src={auction.productThumbnail}
                        alt={auction.productTitle ?? 'Phiên đấu giá'}
                        variant="product"
                        className="h-full w-full object-cover"
                      />
                    </Link>

                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <AuctionStatusBadge status={auction.status} size="sm" />
                        {isActive && auction.endTime && (
                          <span className="inline-flex items-center gap-1 text-xs text-muted">
                            <Clock className="h-3.5 w-3.5 stroke-[1.5]" />
                            <span>Còn lại:</span>
                            <CountdownTimer
                              targetTime={auction.endTime}
                              size="sm"
                              onZero={() => void refetch()}
                            />
                          </span>
                        )}
                        {isPending && auction.startTime && (
                          <span className="inline-flex items-center gap-1 text-xs text-muted">
                            <Clock className="h-3.5 w-3.5 stroke-[1.5]" />
                            <span>Mở sau:</span>
                            <CountdownTimer
                              targetTime={auction.startTime}
                              size="sm"
                              onZero={() => void refetch()}
                            />
                          </span>
                        )}
                        {isEnded && (
                          <span className="inline-flex items-center gap-1 text-xs text-ink font-medium">
                            <ShieldCheck className="h-3.5 w-3.5 text-emerald stroke-[1.5]" />
                            <span>
                              {auction.winnerId
                                ? 'Đã có người thắng'
                                : 'Không có lượt trả giá'}
                            </span>
                          </span>
                        )}
                        {isInitializing && (
                          <span className="text-xs text-amber-strong font-medium">
                            Đang giữ chỗ sản phẩm và khởi tạo phiên...
                          </span>
                        )}
                        {isCancelled && (
                          <span className="text-xs text-danger-strong font-medium">
                            Phiên đấu giá đã bị hủy
                          </span>
                        )}
                      </div>

                      <h2 className="text-base font-semibold text-ink truncate">
                        <Link
                          to={`/auctions/${auction.id}`}
                          className="hover:text-primary transition-colors"
                        >
                          {auction.productTitle ?? 'Chưa có tiêu đề'}
                        </Link>
                      </h2>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
                        <span>
                          Bắt đầu:{' '}
                          <span className="num text-ink">
                            {auction.startTime
                              ? formatLocalTime(auction.startTime)
                              : 'Chưa cập nhật'}
                          </span>
                        </span>
                        <span>
                          Kết thúc:{' '}
                          <span className="num text-ink">
                            {auction.endTime
                              ? formatLocalTime(auction.endTime)
                              : 'Chưa cập nhật'}
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Pricing & Action */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between lg:justify-end gap-4 shrink-0 border-t lg:border-t-0 border-hairline pt-3 lg:pt-0">
                    <div className="space-y-0.5 sm:text-right">
                      <p className="text-[11px] text-muted">
                        {isEnded ? 'Giá chốt' : 'Giá hiện tại'}
                      </p>
                      <p className="num text-base font-bold text-ink">
                        {formatVnd(displayPrice)}
                      </p>
                      <p className="text-[11px] text-muted">
                        Khởi điểm{' '}
                        <span className="num">
                          {formatVnd(auction.startingPrice ?? '0')}
                        </span>{' '}
                        · +
                        <span className="num">
                          {formatVnd(auction.bidIncrement ?? '0')}
                        </span>
                      </p>
                    </div>

                    <Link
                      to={`/auctions/${auction.id}`}
                      className={`h-10 px-4 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                        isActive
                          ? 'bg-primary hover:bg-primary-hover text-white'
                          : 'border border-hairline bg-surface hover:border-ink/40 text-ink'
                      }`}
                    >
                      {isActive ? (
                        <>
                          <Gavel className="h-3.5 w-3.5 stroke-[1.5]" />
                          <span>Vào phòng đấu giá</span>
                        </>
                      ) : (
                        <>
                          <span>Xem chi tiết</span>
                          <ArrowRight className="h-3.5 w-3.5 stroke-[1.5]" />
                        </>
                      )}
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-hairline">
              <p className="text-xs text-muted">
                Trang{' '}
                <span className="num font-semibold text-ink">
                  {currentPage}
                </span>{' '}
                /{' '}
                <span className="num font-semibold text-ink">{totalPages}</span>{' '}
                (<span className="num">{total}</span> phiên đấu giá)
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage <= 1 || isPlaceholderData}
                  className="inline-flex items-center gap-1 h-9 px-3.5 rounded-xl border border-hairline bg-surface text-sm font-medium text-ink hover:border-ink/40 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft className="h-4 w-4 stroke-[1.5]" />
                  Trước
                </button>
                <button
                  type="button"
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage >= totalPages || isPlaceholderData}
                  className="inline-flex items-center gap-1 h-9 px-3.5 rounded-xl border border-hairline bg-surface text-sm font-medium text-ink hover:border-ink/40 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Sau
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
