import React from 'react';
import { Link } from 'react-router-dom';
import type { Auction } from '@/contracts/api.generated';
import { CountdownTimer } from '@/features/auctions/components/CountdownTimer';
import { formatVnd } from '@/lib/money';
import { AppImage, SkeletonCard, StatusBadge } from '@/components/common';
import {
  RECOMMENDATION_SOURCE_LABELS,
  type RecommendationDisplaySource,
} from '../utils/fraudLabels';
import { ArrowRight, Sparkles } from 'lucide-react';

export interface RecommendedAuctionsSectionProps {
  eyebrow: string;
  title: string;
  auctions: Auction[];
  source: RecommendationDisplaySource;
  isLoading: boolean;
  viewAllHref?: string;
  onCountdownZero?: () => void;
}

export const RecommendedAuctionsSection: React.FC<
  RecommendedAuctionsSectionProps
> = ({
  eyebrow,
  title,
  auctions,
  source,
  isLoading,
  viewAllHref = '/auctions',
  onCountdownZero,
}) => {
  if (!isLoading && auctions.length === 0) {
    return null;
  }

  const sourceMeta = RECOMMENDATION_SOURCE_LABELS[source];

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 pb-4 border-b border-hairline">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-bold uppercase tracking-widest text-primary">
              {eyebrow}
            </p>
            {!isLoading && (
              <span
                title={sourceMeta.description}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary-container/80 text-on-primary-container text-[11px] font-bold"
              >
                <Sparkles className="h-3 w-3 text-primary stroke-[2]" />
                <span>{sourceMeta.label}</span>
              </span>
            )}
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-ink">
            {title}
          </h2>
        </div>

        <Link
          to={viewAllHref}
          className="text-sm sm:text-base font-semibold text-primary hover:underline inline-flex items-center gap-1 whitespace-nowrap"
        >
          <span>Xem tất cả</span>
          <ArrowRight className="h-4 w-4 stroke-[1.75]" />
        </Link>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {Array.from({ length: 4 }).map((_, idx) => (
            <SkeletonCard key={idx} />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {auctions.map((auction) => {
            const isPending = auction.status === 'PENDING';
            const countdownTarget = isPending
              ? auction.startTime
              : auction.endTime;

            return (
              <article
                key={auction.id}
                className="group bg-surface border border-hairline rounded-xl overflow-hidden flex flex-col shadow-xs hover:shadow-md hover:border-primary/40 transition-all"
              >
                <Link
                  to={`/auctions/${auction.id}`}
                  className="relative aspect-[4/3] bg-surface-low border-b border-hairline overflow-hidden block"
                  tabIndex={-1}
                >
                  <AppImage
                    src={auction.productThumbnail}
                    alt={auction.productTitle ?? 'Phiên đấu giá'}
                    variant="product"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-3 left-3">
                    <StatusBadge
                      domain="auction"
                      status={auction.status}
                      showDot
                    />
                  </div>
                </Link>

                <div className="p-4 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-muted font-medium">
                        {isPending ? 'Mở sau' : 'Còn lại'}
                      </span>
                      <CountdownTimer
                        targetTime={countdownTarget}
                        size="sm"
                        className="num font-semibold"
                        onZero={onCountdownZero}
                      />
                    </div>
                    <h3 className="text-base font-bold text-ink line-clamp-2 leading-snug">
                      <Link
                        to={`/auctions/${auction.id}`}
                        className="hover:text-primary transition-colors"
                      >
                        {auction.productTitle ?? 'Chưa có tiêu đề'}
                      </Link>
                    </h3>
                  </div>

                  <div className="space-y-3">
                    <div className="bg-surface-low rounded-xl p-3 flex items-baseline justify-between gap-2">
                      <span className="text-xs font-medium text-muted">
                        {isPending ? 'Giá khởi điểm' : 'Giá hiện tại'}
                      </span>
                      <span className="num text-lg font-extrabold text-primary">
                        {formatVnd(
                          isPending
                            ? auction.startingPrice ?? '0'
                            : auction.currentPrice ?? '0'
                        )}
                      </span>
                    </div>
                    <Link
                      to={`/auctions/${auction.id}`}
                      className="w-full h-11 rounded-lg bg-primary hover:bg-primary-hover text-white text-sm font-bold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <span>Vào phòng đấu giá</span>
                      <ArrowRight className="w-4 h-4 stroke-[1.75]" />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
