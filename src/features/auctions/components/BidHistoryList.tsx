import React, { useState } from 'react';
import { useAuctionBids } from '../hooks/useAuctions';
import { formatVnd } from '@/lib/money';
import { formatLocalTime } from '@/lib/time';
import { maskBidderId } from '../utils/auctionHelpers';
import { EmptyState, ErrorState, Skeleton } from '@/components/common';
import { ChevronLeft, ChevronRight, Clock, Trophy } from 'lucide-react';

export interface BidHistoryListProps {
  auctionId: string;
  currentUserId?: string | null;
  isEnded?: boolean;
  winnerId?: string | null;
  className?: string;
}

export const BidHistoryList: React.FC<BidHistoryListProps> = ({
  auctionId,
  currentUserId,
  isEnded = false,
  winnerId,
  className = '',
}) => {
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const {
    data: bidsPage,
    isLoading,
    isError,
    error,
    refetch,
    isPlaceholderData,
  } = useAuctionBids(auctionId, { page, pageSize });

  const bids = bidsPage?.items ?? [];
  const total = bidsPage?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <section
      className={`bg-surface border border-hairline rounded-lg overflow-hidden ${className}`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-hairline bg-stone/40">
        <div>
          <h2 className="text-base font-bold text-ink">Lịch sử đặt giá</h2>
          <p className="text-xs text-muted mt-0.5">
            Lượt trả giá mới nhất được xếp ở đầu danh sách
          </p>
        </div>

        {!isLoading && !isError && (
          <span className="num text-xs font-semibold px-2.5 py-1 bg-surface border border-hairline text-ink rounded">
            {total} lượt
          </span>
        )}
      </div>

      {/* Body */}
      {isLoading ? (
        <div
          className="divide-y divide-hairline"
          role="status"
          aria-label="Đang nạp lịch sử đặt giá"
        >
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="px-5 py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Skeleton className="h-8 w-8 rounded-full shrink-0" />
                <div className="space-y-1.5">
                  <Skeleton className="h-3.5 w-28" />
                  <Skeleton className="h-3 w-36" />
                </div>
              </div>
              <Skeleton className="h-4 w-24" />
            </div>
          ))}
        </div>
      ) : isError ? (
        <ErrorState
          compact
          error={error}
          onRetry={() => void refetch()}
          className="py-8"
        />
      ) : bids.length === 0 ? (
        <div className="p-5">
          <EmptyState
            title="Chưa có lượt đặt giá nào"
            description="Hãy là người đầu tiên tham gia đặt giá cho phiên đấu giá này."
            className="border-0 py-6"
          />
        </div>
      ) : (
        <>
          <div
            className={`divide-y divide-hairline transition-opacity ${
              isPlaceholderData ? 'opacity-50' : 'opacity-100'
            }`}
          >
            {bids.map((bid, index) => {
              const isLeadingBid = page === 1 && index === 0;
              const isCurrentUser = Boolean(
                currentUserId && bid.bidderId === currentUserId
              );
              const isWinner = isEnded && winnerId && bid.bidderId === winnerId;
              const rank = (page - 1) * pageSize + index + 1;

              return (
                <div
                  key={bid.id}
                  className={`px-5 py-3.5 flex items-center justify-between gap-4 ${
                    isLeadingBid
                      ? 'bg-emerald/[0.04]'
                      : isCurrentUser
                      ? 'bg-stone/40'
                      : 'bg-surface'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`num flex items-center justify-center h-8 w-8 rounded-full text-xs font-semibold shrink-0 border ${
                        isLeadingBid
                          ? 'bg-emerald text-white border-emerald'
                          : 'bg-stone text-ink border-hairline'
                      }`}
                    >
                      {isLeadingBid ? (
                        <Trophy className="h-3.5 w-3.5 stroke-[1.5]" />
                      ) : (
                        rank
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-sm font-semibold truncate ${
                            isCurrentUser ? 'text-vermilion' : 'text-ink'
                          }`}
                        >
                          {maskBidderId(bid.bidderId, currentUserId)}
                        </span>

                        {isLeadingBid && !isEnded && (
                          <span className="px-2 py-0.5 rounded bg-emerald/10 border border-emerald/25 text-emerald text-[11px] font-semibold">
                            Dẫn đầu
                          </span>
                        )}

                        {isWinner && (
                          <span className="px-2 py-0.5 rounded bg-emerald/10 border border-emerald/25 text-emerald text-[11px] font-semibold inline-flex items-center gap-1">
                            <Trophy className="h-3 w-3 stroke-[1.5]" />
                            <span>Thắng phiên</span>
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 text-xs text-muted mt-0.5">
                        <Clock className="h-3 w-3 stroke-[1.5] shrink-0" />
                        <span className="num text-[11px]">
                          {bid.createdAt
                            ? formatLocalTime(bid.createdAt)
                            : 'Chưa xác định'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span
                      className={`num text-sm sm:text-base font-bold ${
                        isLeadingBid ? 'text-emerald' : 'text-ink'
                      }`}
                    >
                      {formatVnd(bid.amount ?? '0')}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between px-5 py-3 border-t border-hairline bg-stone/30 text-xs text-muted">
              <span>
                Trang <span className="num font-semibold text-ink">{page}</span>{' '}
                / <span className="num font-semibold text-ink">{totalPages}</span>
              </span>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1 || isPlaceholderData}
                  className="w-8 h-8 flex items-center justify-center border border-hairline bg-surface rounded-lg text-ink hover:border-ink disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  aria-label="Trang trước"
                >
                  <ChevronLeft className="h-4 w-4 stroke-[1.5]" />
                </button>

                <span className="num px-2 font-semibold text-ink">{page}</span>

                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages || isPlaceholderData}
                  className="w-8 h-8 flex items-center justify-center border border-hairline bg-surface rounded-lg text-ink hover:border-ink disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  aria-label="Trang sau"
                >
                  <ChevronRight className="h-4 w-4 stroke-[1.5]" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
};
