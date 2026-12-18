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
  onCountdownZero?: () => void;
}

export const DEFAULT_AUCTION_PLACEHOLDER =
  'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200" viewBox="0 0 24 24" fill="none" stroke="%235C5C58" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>';

export const AuctionCard: React.FC<AuctionCardProps> = ({
  auction,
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
    <article className="group bg-surface border border-hairline rounded-lg overflow-hidden flex flex-col hover:border-ink transition-colors">
      {/* 4:3 Thumbnail */}
      <Link
        to={`/auctions/${auction.id}`}
        className="relative aspect-[4/3] bg-stone overflow-hidden border-b border-hairline block"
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
      </Link>

      {/* Body */}
      <div className="p-4 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2">
          {/* Countdown / Phase Line */}
          <div className="flex items-center justify-between gap-2 text-xs min-h-[20px]">
            {isActive && (
              <>
                <span className="text-muted">Còn lại</span>
                <CountdownTimer
                  targetTime={auction.endTime}
                  size="sm"
                  onZero={handleCountdownZero}
                />
              </>
            )}

            {isPending && (
              <>
                <span className="text-muted">Mở sau</span>
                <CountdownTimer
                  targetTime={auction.startTime}
                  size="sm"
                  onZero={handleCountdownZero}
                />
              </>
            )}

            {isEnded && (
              <>
                <span className="text-muted">Kết quả</span>
                <span className="font-medium text-ink inline-flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald stroke-[1.5]" />
                  <span>
                    {auction.winnerId ? 'Đã có người thắng' : 'Không có lượt trả'}
                  </span>
                </span>
              </>
            )}

            {isCancelled && (
              <span className="text-vermilion font-medium">
                Phiên đấu giá đã bị hủy
              </span>
            )}

            {isInitializing && (
              <span className="text-amber font-medium">
                Đang khởi tạo phiên...
              </span>
            )}
          </div>

          {/* Title */}
          <h2
            className="text-sm font-semibold text-ink line-clamp-2 leading-snug group-hover:text-vermilion transition-colors"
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
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald/10 text-emerald border border-emerald/25 text-[11px] font-semibold">
              <UserCheck className="h-3 w-3 stroke-[1.75]" />
              <span>Bạn đang dẫn đầu</span>
            </span>
          )}
        </div>

        {/* Pricing & Action */}
        <div className="pt-3 border-t border-hairline space-y-3">
          <div className="space-y-1">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs text-muted">
                {isEnded ? 'Giá chốt' : 'Giá hiện tại'}
              </span>
              <span className="num text-base font-bold text-ink">
                {formatVnd(displayPrice)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px] text-muted">
              <span>
                Khởi điểm:{' '}
                <span className="num">
                  {formatVnd(auction.startingPrice ?? '0')}
                </span>
              </span>
              <span>
                +<span className="num">{formatVnd(auction.bidIncrement ?? '0')}</span>
              </span>
            </div>
          </div>

          <Link
            to={`/auctions/${auction.id}`}
            className={`w-full h-10 rounded-lg text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors ${
              isActive
                ? 'bg-vermilion hover:bg-vermilion/90 text-white'
                : 'bg-surface border border-hairline hover:border-ink text-ink'
            }`}
          >
            <span>{isActive ? 'Vào phòng đấu giá' : 'Xem chi tiết'}</span>
            <ArrowRight className="w-4 h-4 stroke-[1.5]" />
          </Link>
        </div>
      </div>
    </article>
  );
};
