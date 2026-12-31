import React from 'react';
import { Link } from 'react-router-dom';
import { useAppSelector } from '@/store';
import { useForMeRecommendations } from './hooks/useAiRecommendations';
import { RECOMMENDATION_SOURCE_LABELS } from './utils/fraudLabels';
import { CountdownTimer } from '@/features/auctions/components/CountdownTimer';
import { formatVnd } from '@/lib/money';
import {
  AppImage,
  EmptyState,
  SkeletonCard,
  StatusBadge,
} from '@/components/common';
import { ArrowRight, ChevronRight, RefreshCw, Sparkles } from 'lucide-react';

export const RecommendationsPage: React.FC = () => {
  const { user } = useAppSelector((state) => state.auth);

  const { data, isLoading, isFetching, refetch } = useForMeRecommendations({
    enabled: Boolean(user?.id),
    userId: user?.id,
    limit: 20,
  });

  const auctions = data?.auctions ?? [];
  const source = data?.source ?? 'hybrid';
  const sourceMeta = RECOMMENDATION_SOURCE_LABELS[source];
  const scoresByAuctionId = data?.scoresByAuctionId ?? {};
  const showScoreBadge = source === 'hybrid' || source === 'content';

  return (
    <div className="space-y-6 pb-16">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-xs sm:text-sm text-muted">
        <Link to="/" className="hover:text-primary transition-colors">
          Khám phá
        </Link>
        <ChevronRight className="h-4 w-4 shrink-0 stroke-[1.5]" />
        <span className="text-ink font-semibold">Dành cho bạn</span>
      </nav>

      {/* Header */}
      <div className="bg-surface border border-hairline rounded-2xl shadow-xs p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-container text-on-primary-container text-xs font-bold">
              <Sparkles className="h-3.5 w-3.5 text-primary stroke-[2]" />
              <span>{sourceMeta.label}</span>
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-ink">
            Đề xuất dành riêng cho bạn
          </h1>
          <p className="text-sm text-muted max-w-2xl">
            {sourceMeta.description}. Danh sách được xếp hạng tự động theo độ
            tương đồng nội dung (TF-IDF), lọc cộng tác, độ phổ biến, độ gấp sắp
            đóng và mức giá phù hợp.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            disabled={isFetching}
            onClick={() => void refetch()}
            className="h-10 px-4 rounded-xl border border-outline bg-surface hover:border-primary text-sm font-semibold text-ink inline-flex items-center gap-2 transition-colors disabled:opacity-60"
          >
            <RefreshCw
              className={`h-4 w-4 stroke-[1.75] ${isFetching ? 'animate-spin' : ''}`}
            />
            <span>Làm mới gợi ý</span>
          </button>
          <Link
            to="/auctions"
            className="h-10 px-4 rounded-xl bg-surface-low border border-primary/20 hover:bg-primary-container text-sm font-semibold text-on-primary-container inline-flex items-center gap-1.5 transition-colors"
          >
            <span>Xem toàn bộ sàn đấu giá</span>
            <ArrowRight className="h-4 w-4 stroke-[1.75]" />
          </Link>
        </div>
      </div>

      {/* Results Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {Array.from({ length: 8 }).map((_, idx) => (
            <SkeletonCard key={idx} />
          ))}
        </div>
      ) : auctions.length === 0 ? (
        <EmptyState
          title="Chưa có phiên đấu giá phù hợp để đề xuất"
          description="Hiện chưa có phiên nào đang mở hoặc sắp mở trong 24 giờ tới. Hãy xem toàn bộ sàn đấu giá hoặc quay lại sau."
          action={
            <Link
              to="/auctions"
              className="h-11 px-5 rounded-xl bg-primary hover:bg-primary-hover text-white text-sm font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <span>Khám phá sàn đấu giá</span>
              <ArrowRight className="h-4 w-4 stroke-[1.75]" />
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {auctions.map((auction, idx) => {
            const isPending = auction.status === 'PENDING';
            const countdownTarget = isPending
              ? auction.startTime
              : auction.endTime;
            const rawScore = scoresByAuctionId[auction.id];
            const matchPct =
              showScoreBadge && typeof rawScore === 'number' && rawScore > 0
                ? Math.min(100, Math.round(rawScore * 100))
                : null;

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
                  <div className="absolute top-3 left-3 flex items-center gap-1.5">
                    <span className="num px-2 py-0.5 rounded-full bg-ink/80 text-white text-[11px] font-bold">
                      #{idx + 1}
                    </span>
                    <StatusBadge
                      domain="auction"
                      status={auction.status}
                      showDot
                    />
                  </div>
                  {matchPct !== null && (
                    <span className="num absolute top-3 right-3 px-2 py-0.5 rounded-full bg-surface/95 border border-primary/25 text-primary text-[11px] font-extrabold shadow-xs">
                      Phù hợp {matchPct}%
                    </span>
                  )}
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
                        onZero={() => void refetch()}
                      />
                    </div>
                    <h2 className="text-base font-bold text-ink line-clamp-2 leading-snug">
                      <Link
                        to={`/auctions/${auction.id}`}
                        className="hover:text-primary transition-colors"
                      >
                        {auction.productTitle ?? 'Chưa có tiêu đề'}
                      </Link>
                    </h2>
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
    </div>
  );
};
