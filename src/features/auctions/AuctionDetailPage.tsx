import React, { useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuction, useAuctionBids } from './hooks/useAuctions';
import { useAuctionSocket } from './hooks/useAuctionSocket';
import { BidBox } from './components/BidBox';
import { useAppSelector } from '@/store';
import { useProduct } from '@/features/products/hooks/useProducts';
import { usePublicUser } from '@/features/auth/hooks/usePublicUser';
import { ProductGallery } from '@/features/products/components/ProductGallery';
import { ProductDetailsTabs } from '@/features/products/components/ProductDetailsTabs';
import { ConditionBadge } from '@/features/products/components/ConditionBadge';
import { formatVnd } from '@/lib/money';
import { formatLocalTime } from '@/lib/time';
import { AuctionStatusBadge } from './components/AuctionStatusBadge';
import { CountdownTimer } from './components/CountdownTimer';
import { BidHistoryList } from './components/BidHistoryList';
import {
  isUserLeadingBidder,
  maskBidderId,
  resolveAuctionHasBids,
  resolveLeadingBidderId,
} from './utils/auctionHelpers';
import {
  AppImage,
  ErrorState,
  SellerInfoCard,
  Skeleton,
} from '@/components/common';
import {
  AlertTriangle,
  ArrowLeft,
  ChevronRight,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  Tag,
  Trophy,
  UserCheck,
} from 'lucide-react';

export const AuctionDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const currentUser = useAppSelector((state) => state.auth.user);

  const {
    data: auction,
    isLoading: isLoadingAuction,
    isError: isAuctionError,
    error: auctionError,
    refetch: refetchAuction,
  } = useAuction(id);

  const { data: bidsPage, refetch: refetchBids } = useAuctionBids(id, {
    page: 1,
    pageSize: 10,
  });

  const { data: product } = useProduct(auction?.productId);
  const { data: publicSeller } = usePublicUser(auction?.sellerId);

  const {
    isPriceUpdated,
    latestBidderId: socketLatestBidderId,
    isConnected: isSocketConnected,
    isSubscribed: isSocketSubscribed,
  } = useAuctionSocket({
    auctionId: auction?.id,
    currentVersion: auction?.version ?? 0,
    enabled: Boolean(auction?.id),
  });

  const isRealtimeReady = isSocketConnected && isSocketSubscribed;

  const handleCountdownZero = useCallback(() => {
    void refetchAuction();
    void refetchBids();
  }, [refetchAuction, refetchBids]);

  if (isLoadingAuction) {
    return (
      <div
        className="space-y-6 pb-12"
        role="status"
        aria-label="Đang nạp thông tin phiên đấu giá"
      >
        <Skeleton className="h-4 w-56" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-6">
            <Skeleton className="aspect-[4/3] w-full rounded-lg" />
            <Skeleton className="h-48 w-full rounded-lg" />
          </div>
          <div className="lg:col-span-5">
            <Skeleton className="h-96 w-full rounded-lg" />
          </div>
        </div>
      </div>
    );
  }

  if (isAuctionError || !auction) {
    return (
      <div className="max-w-lg mx-auto my-12 space-y-4">
        <ErrorState
          title="Không tìm thấy phiên đấu giá"
          error={auctionError}
          message={
            auctionError?.message ||
            'Phiên đấu giá không tồn tại hoặc đã bị gỡ bỏ khỏi hệ thống.'
          }
          onRetry={() => {
            void refetchAuction();
            void refetchBids();
          }}
        />
        <div className="flex justify-center">
          <Link
            to="/auctions"
            className="h-9 px-4 rounded-lg border border-hairline bg-surface hover:border-ink text-xs font-semibold text-ink inline-flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>Về sàn đấu giá</span>
          </Link>
        </div>
      </div>
    );
  }

  const latestBid = bidsPage?.items?.[0];
  const effectiveLeadingBidderId = resolveLeadingBidderId({
    socketLatestBidderId,
    auctionLeadingBidderId: auction.leadingBidderId,
    latestBidBidderId: latestBid?.bidderId,
  });
  const isLeading = isUserLeadingBidder(
    effectiveLeadingBidderId,
    currentUser?.id
  );
  const isSeller = Boolean(
    currentUser?.id && auction.sellerId === currentUser.id
  );

  const isPending = auction.status === 'PENDING';
  const isActive = auction.status === 'ACTIVE';
  const isEnded = auction.status === 'ENDED';
  const isCancelled = auction.status === 'CANCELLED';
  const isInitializing = auction.status === 'INITIALIZING';

  const isWinner = Boolean(
    isEnded && currentUser?.id && auction.winnerId === currentUser.id
  );

  const totalKnownBids = Math.max(
    bidsPage?.total ?? 0,
    resolveAuctionHasBids({
      totalBids: bidsPage?.total,
      latestBidderId: effectiveLeadingBidderId,
      auctionLeadingBidderId: auction.leadingBidderId,
    }) || latestBid
      ? 1
      : 0
  );

  return (
    <div className="space-y-6 pb-16">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-xs text-muted overflow-x-auto whitespace-nowrap">
        <Link to="/auctions" className="hover:text-ink transition-colors">
          Đấu giá
        </Link>
        <ChevronRight className="h-3.5 w-3.5 shrink-0 stroke-[1.5]" />
        <span className="num text-ink font-medium truncate">
          #{auction.id.slice(0, 8)}
        </span>
      </nav>

      {/* CANCELLED Notice Banner */}
      {isCancelled && (
        <div
          className="flex items-start gap-3 p-4 bg-vermilion/5 border border-vermilion/30 rounded-lg text-vermilion"
          role="alert"
        >
          <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5 stroke-[1.5]" />
          <div>
            <h2 className="font-semibold text-sm">Phiên đấu giá đã bị hủy</h2>
            <p className="text-xs mt-0.5">
              Phiên đấu giá bị hủy do không thể giữ sản phẩm hoặc xảy ra xung
              đột trong hệ thống.
            </p>
          </div>
        </div>
      )}

      {/* INITIALIZING Notice Banner (2s polling) */}
      {isInitializing && (
        <div
          className="flex items-start gap-3 p-4 bg-amber/10 border border-amber/25 rounded-lg text-ink"
          role="status"
        >
          <RefreshCw className="h-5 w-5 text-amber shrink-0 mt-0.5 animate-spin stroke-[1.5]" />
          <div>
            <h2 className="font-semibold text-sm text-amber">
              Đang giữ sản phẩm và khởi tạo phiên...
            </h2>
            <p className="text-xs text-muted mt-0.5">
              Hệ thống đang xác nhận giữ sản phẩm và sẽ tự động chuyển sang trạng
              thái Sắp mở ngay khi hoàn tất.
            </p>
          </div>
        </div>
      )}

      {/* Winner Banner */}
      {isWinner && (
        <div
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 bg-emerald/10 border border-emerald/25 rounded-lg text-emerald"
          role="status"
        >
          <div className="flex items-start gap-3">
            <Trophy className="h-5 w-5 shrink-0 mt-0.5 stroke-[1.5]" />
            <div>
              <h2 className="font-semibold text-sm sm:text-base">
                Chúc mừng! Bạn đã thắng phiên đấu giá này
              </h2>
              <p className="text-xs mt-0.5">
                Giá chốt phiên:{' '}
                <strong className="num">
                  {formatVnd(auction.finalPrice ?? auction.currentPrice ?? '0')}
                </strong>
                . Vui lòng kiểm tra mục Đơn hàng để hoàn tất thanh toán.
              </p>
            </div>
          </div>
          <Link
            to="/orders"
            className="h-9 px-4 rounded-lg bg-emerald hover:bg-emerald/90 text-white text-xs font-semibold inline-flex items-center justify-center shrink-0 transition-colors"
          >
            Xem đơn hàng của bạn
          </Link>
        </div>
      )}

      {/* Asymmetric 7/5 Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column (7 cols): Gallery, Session Metadata, Seller Card, Details & Bid History */}
        <div className="lg:col-span-7 space-y-6">
          {product?.images && product.images.length > 0 ? (
            <ProductGallery
              images={product.images}
              productTitle={product.title ?? auction.productTitle ?? undefined}
            />
          ) : (
            <div className="aspect-[4/3] bg-stone border border-hairline rounded-lg overflow-hidden">
              <AppImage
                src={auction.productThumbnail}
                alt={auction.productTitle ?? 'Sản phẩm đấu giá'}
                variant="product"
                loading="eager"
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <div className="bg-surface border border-hairline rounded-lg p-6 space-y-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <AuctionStatusBadge status={auction.status} size="sm" />
                {product?.condition && (
                  <ConditionBadge condition={product.condition} size="sm" />
                )}
                {product?.category?.name && (
                  <span className="inline-flex items-center gap-1 text-xs text-ink font-medium bg-stone border border-hairline px-2 py-0.5 rounded">
                    <Tag className="h-3 w-3 text-muted stroke-[1.5]" />
                    {product.category.name}
                  </span>
                )}
                <span className="num text-xs text-muted bg-canvas border border-hairline px-2 py-0.5 rounded">
                  #{auction.id.slice(0, 8)}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-ink leading-tight">
                {auction.productTitle ?? 'Chưa có tiêu đề'}
              </h1>
            </div>

            <div className="pt-5 border-t border-hairline">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-muted mb-3">
                Thông tin phiên đấu giá
              </h2>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2 text-sm">
                <div className="flex items-center justify-between py-2 border-b border-hairline">
                  <dt className="text-muted">Mã phiên</dt>
                  <dd className="num text-xs font-semibold text-ink">
                    {auction.id.slice(0, 8)}...
                  </dd>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-hairline">
                  <dt className="text-muted">Người bán</dt>
                  <dd className="font-medium text-ink truncate max-w-[180px]">
                    {publicSeller?.name ??
                      maskBidderId(auction.sellerId, currentUser?.id)}
                    {isSeller ? ' (Bạn)' : ''}
                  </dd>
                </div>
                <div className="flex items-center justify-between py-2 border-b border-hairline sm:border-b-0">
                  <dt className="text-muted">Thời gian mở</dt>
                  <dd className="num text-xs font-medium text-ink">
                    {auction.startTime
                      ? formatLocalTime(auction.startTime)
                      : 'Chưa xác định'}
                  </dd>
                </div>
                <div className="flex items-center justify-between py-2">
                  <dt className="text-muted">Thời gian đóng</dt>
                  <dd className="num text-xs font-medium text-ink">
                    {auction.endTime
                      ? formatLocalTime(auction.endTime)
                      : 'Chưa xác định'}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          <SellerInfoCard
            sellerId={auction.sellerId}
            currentUserId={currentUser?.id}
            compact
          />

          {product ? (
            <ProductDetailsTabs
              product={product}
              mode="compact"
              hideCompactTitle
            />
          ) : (
            auction.productId && (
              <div className="bg-surface border border-hairline rounded-lg p-5 flex items-center justify-between gap-3">
                <span className="text-xs text-muted">
                  Xem đầy đủ mô tả, thông số và thông tin chi tiết sản phẩm.
                </span>
                <Link
                  to={`/products/${auction.productId}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-vermilion hover:underline shrink-0"
                >
                  <span>Xem chi tiết sản phẩm</span>
                  <ExternalLink className="h-3.5 w-3.5 stroke-[1.5]" />
                </Link>
              </div>
            )
          )}

          <BidHistoryList
            auctionId={auction.id}
            currentUserId={currentUser?.id}
            isEnded={isEnded}
            winnerId={auction.winnerId}
          />
        </div>

        {/* Right Column (5 cols): Sticky Bidding Cockpit */}
        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-24 space-y-5">
            <section
              className={`bg-surface border border-ink rounded-lg p-6 space-y-5 ${
                isPriceUpdated ? 'flash' : ''
              }`}
            >
              {/* Status + Realtime Connection */}
              <div className="flex items-center justify-between gap-3">
                <AuctionStatusBadge status={auction.status} size="md" />
                {isActive && (
                  <span
                    className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                      isRealtimeReady ? 'text-emerald' : 'text-muted'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        isRealtimeReady
                          ? 'bg-emerald animate-pulse'
                          : 'bg-muted'
                      }`}
                      aria-hidden="true"
                    />
                    <span>
                      {isRealtimeReady
                        ? 'Kết nối trực tiếp'
                        : 'Đang kết nối...'}
                    </span>
                  </span>
                )}
              </div>

              {/* Countdown Bar */}
              <div className="bg-canvas border border-hairline rounded-lg px-4 py-3 flex items-center justify-between gap-3">
                <span className="text-xs font-medium text-muted">
                  {isActive
                    ? 'Thời gian còn lại'
                    : isPending
                    ? 'Mở sau'
                    : 'Trạng thái'}
                </span>

                {isActive && (
                  <CountdownTimer
                    targetTime={auction.endTime}
                    size="lg"
                    onZero={handleCountdownZero}
                  />
                )}
                {isPending && (
                  <CountdownTimer
                    targetTime={auction.startTime}
                    size="lg"
                    onZero={handleCountdownZero}
                  />
                )}
                {isEnded && (
                  <span className="text-xs font-semibold text-ink">
                    Phiên đã kết thúc
                  </span>
                )}
                {isInitializing && (
                  <span className="text-xs font-semibold text-amber">
                    Đang khởi tạo
                  </span>
                )}
                {isCancelled && (
                  <span className="text-xs font-semibold text-vermilion">
                    Đã hủy
                  </span>
                )}
              </div>

              {/* Current Price & Increments */}
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                    {isEnded ? 'Giá chốt phiên' : 'Giá hiện tại'}
                  </p>
                  {isPriceUpdated && (
                    <span className="text-[11px] font-semibold text-vermilion">
                      Vừa cập nhật
                    </span>
                  )}
                </div>
                <div className="num text-3xl sm:text-[34px] leading-tight font-bold text-ink mt-1">
                  {formatVnd(
                    isEnded
                      ? auction.finalPrice ?? auction.currentPrice ?? '0'
                      : auction.currentPrice ?? '0'
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4 pt-4 mt-4 border-t border-hairline">
                  <div>
                    <p className="text-xs text-muted">Giá khởi điểm</p>
                    <p className="num text-sm font-semibold text-ink mt-0.5">
                      {formatVnd(auction.startingPrice ?? '0')}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted">Bước giá tối thiểu</p>
                    <p className="num text-sm font-semibold text-ink mt-0.5">
                      +{formatVnd(auction.bidIncrement ?? '0')}
                    </p>
                  </div>
                </div>
              </div>

              {/* Leading / Ended Status Strip */}
              {!isEnded && isLeading && (
                <div className="flex items-center gap-2.5 p-3 rounded-lg bg-emerald/10 border border-emerald/25 text-emerald text-xs font-semibold">
                  <UserCheck className="h-4 w-4 shrink-0 stroke-[1.5]" />
                  <span>Bạn đang dẫn đầu phiên đấu giá này</span>
                </div>
              )}

              {!isEnded && !isLeading && effectiveLeadingBidderId && (
                <div className="flex items-center justify-between p-3 rounded-lg bg-canvas border border-hairline text-xs">
                  <span className="text-muted">Người dẫn đầu hiện tại</span>
                  <span className="font-semibold text-ink">
                    {maskBidderId(effectiveLeadingBidderId, currentUser?.id)}
                  </span>
                </div>
              )}

              {isEnded && (
                <div className="p-3.5 rounded-lg bg-canvas border border-hairline space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted">Người thắng cuộc</span>
                    <span className="font-semibold text-ink inline-flex items-center gap-1">
                      <ShieldCheck className="h-4 w-4 text-emerald stroke-[1.5]" />
                      <span>
                        {auction.winnerId
                          ? maskBidderId(auction.winnerId, currentUser?.id)
                          : 'Không có lượt đặt giá'}
                      </span>
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-hairline">
                    <span className="text-muted">Giá chiến thắng</span>
                    <span className="num font-bold text-ink">
                      {formatVnd(
                        auction.finalPrice ?? auction.currentPrice ?? '0'
                      )}
                    </span>
                  </div>
                </div>
              )}

              {/* Embedded BidBox */}
              <BidBox
                embedded
                auction={auction}
                latestBidderId={effectiveLeadingBidderId}
                totalBids={totalKnownBids}
                onBidSuccess={() => {
                  void refetchAuction();
                  void refetchBids();
                }}
                onOutbidRefetch={() => {
                  void refetchAuction();
                  void refetchBids();
                }}
              />
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
