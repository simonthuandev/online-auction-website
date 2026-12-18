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
  embedded?: boolean;
  className?: string;
}

function getBidderInitials(label: string): string {
  if (label === 'Bạn') return 'B';
  const cleaned = label.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  return cleaned.slice(-2) || 'BG';
}

export const BidHistoryList: React.FC<BidHistoryListProps> = ({
  auctionId,
  currentUserId,
  isEnded = false,
  winnerId,
  embedded = false,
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

  const wrapperClass = embedded
    ? `pt-5 border-t border-hairline space-y-3 ${className}`
    : `bg-surface border border-hairline rounded-2xl shadow-xs overflow-hidden ${className}`;

  const headerClass = embedded
    ? 'flex items-center justify-between gap-3'
    : 'flex items-center justify-between gap-4 px-5 py-4 border-b border-hairline bg-surface-low/60';

  return (
    <section className={wrapperClass}>
      {/* Header */}
      <div className={headerClass}>
        <div>
          <h2
            className={`${
              embedded ? 'text-sm sm:text-base' : 'text-base sm:text-lg'
            } font-bold text-ink inline-flex items-center gap-2`}
          >
            <span
              className="w-2 h-2 rounded-full bg-emerald animate-pulse shrink-0"
              aria-hidden="true"
            />
            <span>
              {embedded ? 'Lịch sử trả giá trực tiếp' : 'Lịch sử đặt giá'}
            </span>
          </h2>
          {!embedded && (
            <p className="text-xs sm:text-sm text-muted mt-0.5">
              Lượt trả giá mới nhất được xếp ở đầu danh sách
            </p>
          )}
        </div>

        {!isLoading && !isError && (
          <span className="num text-xs font-bold px-2.5 py-1 bg-surface-low border border-hairline text-ink rounded-full">
            {total} lượt
          </span>
        )}
      </div>

      {/* Body */}
      {isLoading ? (
        <div
          className={`divide-y divide-hairline ${
            embedded ? 'rounded-xl border border-hairline overflow-hidden' : ''
          }`}
          role="status"
          aria-label="Đang nạp lịch sử đặt giá"
        >
          {Array.from({ length: embedded ? 3 : 5 }).map((_, idx) => (
            <div
              key={idx}
              className="px-4 py-3.5 flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3">
                <Skeleton className="h-9 w-9 rounded-full shrink-0" />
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
        <div
          className={
            embedded ? 'rounded-xl border border-hairline overflow-hidden' : ''
          }
        >
          <ErrorState
            compact
            error={error}
            onRetry={() => void refetch()}
            className="py-6"
          />
        </div>
      ) : bids.length === 0 ? (
        <div
          className={
            embedded
              ? 'p-4 rounded-xl bg-surface-low border border-hairline text-center text-sm text-muted'
              : 'p-5'
          }
        >
          {embedded ? (
            'Chưa có lượt đặt giá nào. Hãy là người đầu tiên đặt giá!'
          ) : (
            <EmptyState
              title="Chưa có lượt đặt giá nào"
              description="Hãy là người đầu tiên tham gia đặt giá cho phiên đấu giá này."
              className="border-0 shadow-none py-6"
            />
          )}
        </div>
      ) : (
        <div
          className={
            embedded
              ? 'rounded-xl border border-hairline overflow-hidden bg-surface'
              : ''
          }
        >
          <div
            className={`divide-y divide-hairline transition-opacity ${
              embedded ? 'max-h-[340px] overflow-y-auto custom-scrollbar' : ''
            } ${isPlaceholderData ? 'opacity-50' : 'opacity-100'}`}
          >
            {bids.map((bid, index) => {
              const isLeadingBid = page === 1 && index === 0;
              const isCurrentUser = Boolean(
                currentUserId && bid.bidderId === currentUserId
              );
              const isWinner = isEnded && winnerId && bid.bidderId === winnerId;
              const rank = (page - 1) * pageSize + index + 1;

              const maskedLabel = maskBidderId(bid.bidderId, currentUserId);

              return (
                <div
                  key={bid.id}
                  className={`${
                    embedded ? 'px-4 py-3' : 'px-5 py-3.5'
                  } flex items-center justify-between gap-3 ${
                    isLeadingBid
                      ? 'bg-emerald-soft/75 border-l-4 border-l-emerald-strong'
                      : isCurrentUser
                      ? 'bg-surface-low/80'
                      : 'bg-surface'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`num flex items-center justify-center h-9 w-9 rounded-full text-xs font-bold shrink-0 ${
                        isLeadingBid
                          ? 'bg-emerald-strong text-white'
                          : isCurrentUser
                          ? 'bg-primary text-white'
                          : 'bg-surface-container text-on-primary-container'
                      }`}
                    >
                      {isLeadingBid ? (
                        <Trophy className="h-4 w-4 stroke-[1.75]" />
                      ) : (
                        embedded ? getBidderInitials(maskedLabel) : rank
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`text-sm font-bold truncate ${
                            isCurrentUser ? 'text-primary' : 'text-ink'
                          }`}
                        >
                          {maskedLabel}
                        </span>

                        {isLeadingBid && !isEnded && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-strong text-white text-[11px] font-bold uppercase tracking-wide">
                            Dẫn đầu
                          </span>
                        )}

                        {isWinner && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-strong text-white text-[11px] font-bold inline-flex items-center gap-1">
                            <Trophy className="h-3 w-3 stroke-[1.75]" />
                            <span>Thắng phiên</span>
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 text-xs text-muted mt-0.5">
                        <Clock className="h-3 w-3 stroke-[1.5] shrink-0" />
                        <span className="num text-xs">
                          {bid.createdAt
                            ? formatLocalTime(bid.createdAt)
                            : 'Chưa xác định'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span
                      className={`num text-sm sm:text-base font-extrabold ${
                        isLeadingBid ? 'text-emerald-strong' : 'text-ink'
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
            <div className="flex items-center justify-between px-4 py-2.5 border-t border-hairline bg-surface-low/60 text-xs text-muted">
              <span>
                Trang <span className="num font-bold text-ink">{page}</span>{' '}
                / <span className="num font-bold text-ink">{totalPages}</span>
              </span>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1 || isPlaceholderData}
                  className="w-8 h-8 flex items-center justify-center border border-outline bg-surface rounded-lg text-ink hover:border-primary disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  aria-label="Trang trước"
                >
                  <ChevronLeft className="h-4 w-4 stroke-[1.75]" />
                </button>

                <span className="num px-2 font-bold text-ink">{page}</span>

                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages || isPlaceholderData}
                  className="w-8 h-8 flex items-center justify-center border border-outline bg-surface rounded-lg text-ink hover:border-primary disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  aria-label="Trang sau"
                >
                  <ChevronRight className="h-4 w-4 stroke-[1.75]" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
