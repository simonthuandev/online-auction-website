import React, { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import type { Auction } from '@/contracts/api.generated';
import { AppImage } from '@/components/common';
import { useAppSelector } from '@/store';
import { AUCTION_QUERY_KEYS } from '../hooks/useAuctions';
import { AuctionStatusBadge } from './AuctionStatusBadge';
import { CountdownTimer } from './CountdownTimer';
import { formatVnd } from '@/lib/money';
import { ArrowRight, ShieldCheck, UserCheck } from 'lucide-react';

export interface AuctionCardProps {
  auction: Auction;
  categoryName?: string;
  onCountdownZero?: () => void;
}

export const DEFAULT_AUCTION_PLACEHOLDER =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 24 24" fill="none" stroke="%235C5C58" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>';

export const AuctionCard: React.FC<AuctionCardProps> = ({
  auction,
  categoryName,
  onCountdownZero,
}) => {
  const queryClient = useQueryClient();
  const currentUser = useAppSelector((state) => state.auth.user);

  const handleCountdownZero = useCallback(() => {
    onCountdownZero?.();
    void queryClient.invalidateQueries({
      queryKey: AUCTION_QUERY_KEYS.lists(),
    });
    void queryClient.invalidateQueries({
      queryKey: AUCTION_QUERY_KEYS.sellerAll,
    });
  }, [onCountdownZero, queryClient]);
  const isPending = auction.status === 'PENDING';
  const isActive = auction.status === 'ACTIVE';
  const isEnded = auction.status === 'ENDED';
  const isCancelled = auction.status === 'CANCELLED';
  const isInitializing = auction.status === 'INITIALIZING';
  const isLeading =
    isActive &&
    Boolean(currentUser?.id && auction.leadingBidderId === currentUser.id);

  const displayPrice = isEnded
    ? auction.finalPrice ?? auction.currentPrice ?? '0'
    : auction.currentPrice ?? '0';

  return (
    <article className="group bg-surface border border-hairline rounded-2xl overflow-hidden flex flex-col shadow-xs hover:shadow-md hover:border-primary/40 transition-all">
      {/* 4:3 Thumbnail */}
      <Link
        to={`/auctions/${auction.id}`}
        className="relative aspect-[4/3] bg-surface-low overflow-hidden border-b border-hairline block"
        tabIndex={-1}
      >
        <AppImage
          src={auction.productThumbnail}
          alt={auction.productTitle ?? 'Phiên đấu giá'}
          variant="product"
          className="w-full h-full object-cover"
        />

        <div className="absolute top-3 left-3">
          <AuctionStatusBadge status={auction.status} size="sm" />
        </div>

        {(isActive || isPending) && (
          <div className="absolute top-3 right-3">
            <CountdownTimer
              variant="overlay"
              targetTime={isActive ? auction.endTime : auction.startTime}
              onZero={handleCountdownZero}
            />
          </div>
        )}
      </Link>

      {/* Body */}
      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2">
          {categoryName && (
            <p className="text-xs font-bold uppercase tracking-wide text-primary truncate">
              {categoryName}
            </p>
          )}

          {/* Title */}
          <h2
            className="text-base sm:text-[17px] font-bold text-ink line-clamp-2 leading-snug group-hover:text-primary transition-colors"
            title={auction.productTitle ?? 'Sản phẩm đấu giá'}
          >
            <Link
              to={`/auctions/${auction.id}`}
              className="outline-hidden focus:underline"
            >
              {auction.productTitle ?? 'Chưa có tiêu đề'}
            </Link>
          </h2>

          {isLeading && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-soft text-emerald-strong border border-emerald-border text-xs font-semibold">
              <UserCheck className="h-3.5 w-3.5 stroke-[1.75]" />
              <span>Bạn đang dẫn đầu</span>
            </span>
          )}

          {isEnded && (
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-strong">
              <ShieldCheck className="h-4 w-4 stroke-[1.75]" />
              <span>
                {auction.winnerId ? 'Đã có người thắng' : 'Không có lượt trả'}
              </span>
            </div>
          )}

          {isCancelled && (
            <p className="text-xs text-danger-strong font-semibold">
              Phiên đấu giá đã bị hủy
            </p>
          )}

          {isInitializing && (
            <p className="text-xs text-amber-strong font-semibold">
              Đang khởi tạo phiên...
            </p>
          )}
        </div>

        {/* Pricing & Action */}
        <div className="space-y-3">
          <div className="bg-surface-low rounded-xl p-3.5 space-y-1">
            <span className="block text-xs font-medium text-muted">
              {isEnded
                ? 'Giá chốt'
                : isPending
                ? 'Giá khởi điểm'
                : 'Giá hiện tại'}
            </span>
            <span className="block num text-xl font-extrabold text-primary">
              {formatVnd(displayPrice)}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs text-muted px-0.5">
            <span>
              Khởi điểm:{' '}
              <span className="num font-semibold text-ink">
                {formatVnd(auction.startingPrice ?? '0')}
              </span>
            </span>
            <span>
              Bước giá:{' '}
              <span className="num font-semibold text-ink">
                +{formatVnd(auction.bidIncrement ?? '0')}
              </span>
            </span>
          </div>

          <Link
            to={`/auctions/${auction.id}`}
            className={`w-full h-11 rounded-xl text-sm font-bold flex items-center justify-center gap-1.5 transition-colors ${
              isActive
                ? 'bg-primary hover:bg-primary-hover text-white shadow-xs'
                : isPending
                ? 'bg-surface-low hover:bg-primary-container text-on-primary-container border border-primary/15'
                : 'bg-surface hover:bg-surface-low border border-outline text-ink'
            }`}
          >
            <span>
              {isActive
                ? 'Xem phòng đấu giá'
                : isPending
                ? 'Xem chi tiết phiên'
                : 'Xem chi tiết'}
            </span>
            <ArrowRight className="w-4 h-4 stroke-[1.75]" />
          </Link>
        </div>
      </div>
    </article>
  );
};
