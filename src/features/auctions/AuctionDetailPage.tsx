import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  useAuction,
  useAuctionBids,
  useAuctionDepositStatus,
} from './hooks/useAuctions';
import { useAuctionSocket } from './hooks/useAuctionSocket';
import {
  useSimilarAuctions,
  useTrackAiEvent,
} from '@/features/ai/hooks/useAiRecommendations';
import { RecommendedAuctionsSection } from '@/features/ai/components/RecommendedAuctionsSection';
import { BidBox } from './components/BidBox';
import { DepositPayModal } from './components/DepositPayModal';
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
  Clock,
  ExternalLink,
  FileCheck2,
  Heart,
  RefreshCw,
  ShieldCheck,
  Tag,
  Trophy,
  UserCheck,
} from 'lucide-react';

export const AuctionDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const currentUser = useAppSelector((state) => state.auth.user);
  const isAdmin = currentUser?.role === 'ADMIN';
  const isBidderUser = currentUser?.role === 'USER';
  const [depositModalOpen, setDepositModalOpen] = useState(false);
  const [watchedAuctionIds, setWatchedAuctionIds] = useState<Record<string, boolean>>({});
  const [isTrackingWatch, setIsTrackingWatch] = useState(false);
  const trackedViewsRef = useRef<Set<string>>(new Set());
  const trackAiEvent = useTrackAiEvent();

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

  const auctionRequiresDeposit = Boolean(
    auction?.depositAmount && BigInt(auction.depositAmount) > 0n
  );
  const { data: depositStatus, refetch: refetchDepositStatus } =
    useAuctionDepositStatus(
      auction?.id,
      Boolean(
        currentUser?.id &&
          !isAdmin &&
          auction?.id &&
          auction.sellerId !== currentUser.id &&
          auctionRequiresDeposit
      )
    );

  const { data: product } = useProduct(auction?.productId);
  const { data: publicSeller } = usePublicUser(auction?.sellerId);

  const {
    data: similarData,
    isLoading: isLoadingSimilar,
    refetch: refetchSimilar,
  } = useSimilarAuctions({
    auctionId: auction?.id,
    categoryId: product?.categoryId ?? auction?.categoryId,
    userId: currentUser?.id,
    isAiEligible: isBidderUser,
    enabled: Boolean(auction?.id && !isAdmin),
    limit: 8,
  });

  useEffect(() => {
    if (!isBidderUser || !auction?.id || !currentUser?.id) return;
    if (auction.sellerId === currentUser.id) return;
    if (trackedViewsRef.current.has(auction.id)) return;
    trackedViewsRef.current.add(auction.id);
    void trackAiEvent(auction.id, 'view');
  }, [auction?.id, auction?.sellerId, currentUser?.id, isBidderUser, trackAiEvent]);

  const handleWatchAuction = useCallback(async () => {
    if (!auction?.id || !isBidderUser || isTrackingWatch) return;
    setIsTrackingWatch(true);
    try {
      const ok = await trackAiEvent(auction.id, 'watch');
      if (ok) {
        setWatchedAuctionIds((prev) => ({ ...prev, [auction.id]: true }));
        toast.success('Đã lưu quan tâm để cải thiện gợi ý đấu giá cho bạn.');
      } else {
        toast.error('Chưa thể ghi nhận lượt quan tâm lúc này. Vui lòng thử lại.');
      }
    } finally {
      setIsTrackingWatch(false);
    }
  }, [auction?.id, isBidderUser, isTrackingWatch, trackAiEvent]);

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

  const depositRequired =
    depositStatus?.depositRequired ?? auctionRequiresDeposit;
  const effectiveDepositAmount =
    depositStatus?.depositAmount ?? auction.depositAmount ?? '0';
  const effectiveDepositPercent =
    (depositStatus?.depositRateBps ?? auction.depositRateBps ?? 0) / 100;
  const hasHeldDeposit =
    depositStatus?.depositStatus === 'HELD' ||
    depositStatus?.depositStatus === 'APPLIED' ||
    Boolean(depositStatus?.hasDeposit && depositStatus?.depositStatus !== 'REFUNDED' && depositStatus?.depositStatus !== 'FORFEITED');
  const canPrePayDeposit = Boolean(
    currentUser?.id &&
      !isAdmin &&
      !isSeller &&
      depositRequired &&
      !hasHeldDeposit &&
      (isPending || isActive)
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
      <nav className="flex items-center gap-1.5 text-xs sm:text-sm text-muted overflow-x-auto whitespace-nowrap">
        <Link to="/auctions" className="hover:text-primary transition-colors">
          Đấu giá
        </Link>
        <ChevronRight className="h-4 w-4 shrink-0 stroke-[1.5]" />
        <span className="num text-ink font-semibold truncate">
          #{auction.id.slice(0, 8)}
        </span>
      </nav>

      {/* CANCELLED Notice Banner */}
      {isCancelled && (
        <div
          className="flex items-start gap-3 p-4 bg-danger-soft border border-danger-border rounded-xl text-danger-strong"
          role="alert"
        >
          <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5 stroke-[1.75]" />
          <div>
            <h2 className="font-bold text-sm sm:text-base">
              Phiên đấu giá đã bị hủy
            </h2>
            <p className="text-xs sm:text-sm mt-0.5">
              Phiên đấu giá bị hủy do không thể giữ sản phẩm hoặc xảy ra xung
              đột trong hệ thống.
            </p>
          </div>
        </div>
      )}

      {/* INITIALIZING Notice Banner (2s polling) */}
      {isInitializing && (
        <div
          className="flex items-start gap-3 p-4 bg-amber-soft border border-amber-border rounded-xl text-ink"
          role="status"
        >
          <RefreshCw className="h-5 w-5 text-amber-strong shrink-0 mt-0.5 animate-spin stroke-[1.75]" />
          <div>
            <h2 className="font-bold text-sm sm:text-base text-amber-strong">
              Đang giữ sản phẩm và khởi tạo phiên...
            </h2>
            <p className="text-xs sm:text-sm text-muted mt-0.5">
              Hệ thống đang xác nhận giữ sản phẩm và sẽ tự động chuyển sang trạng
              thái Sắp mở ngay khi hoàn tất.
            </p>
          </div>
        </div>
      )}

      {/* Winner Banner */}
      {isWinner && (
        <div
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-5 bg-emerald-soft border border-emerald-border rounded-2xl text-emerald-strong"
          role="status"
        >
          <div className="flex items-start gap-3">
            <Trophy className="h-5 w-5 shrink-0 mt-0.5 stroke-[1.75]" />
            <div>
              <h2 className="font-bold text-base sm:text-lg">
                Chúc mừng! Bạn đã thắng phiên đấu giá này
              </h2>
              <p className="text-xs sm:text-sm mt-0.5">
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
            className="h-10 px-4 rounded-xl bg-emerald-strong hover:bg-emerald-strong/90 text-white text-sm font-bold inline-flex items-center justify-center shrink-0 transition-colors"
          >
            Xem đơn hàng của bạn
          </Link>
        </div>
      )}

      {/* Asymmetric 7/5 Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column (7 cols): Gallery, Title/Session Metadata, Seller Card, Details Tabs */}
        <div className="lg:col-span-7 space-y-6">
          {product?.images && product.images.length > 0 ? (
            <ProductGallery
              images={product.images}
              productTitle={product.title ?? auction.productTitle ?? undefined}
            />
          ) : (
            <div className="aspect-[4/3] bg-surface-low border border-hairline rounded-2xl shadow-xs overflow-hidden">
              <AppImage
                src={auction.productThumbnail}
                alt={auction.productTitle ?? 'Sản phẩm đấu giá'}
                variant="product"
                loading="eager"
                className="w-full h-full object-cover"
              />
            </div>
          )}

          <div className="bg-surface border border-hairline rounded-2xl shadow-xs p-6 space-y-5">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <AuctionStatusBadge status={auction.status} size="sm" />
                {product?.condition && (
                  <ConditionBadge condition={product.condition} size="sm" />
                )}
                {product?.category?.name && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-on-primary-container bg-primary-container/70 border border-primary/15 px-2.5 py-0.5 rounded-full">
                    <Tag className="h-3.5 w-3.5 text-primary stroke-[1.75]" />
                    {product.category.name}
                  </span>
                )}
                {product?.appraisal?.documentUrl && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-strong bg-emerald-soft border border-emerald-border px-2.5 py-0.5 rounded-full">
                    <FileCheck2 className="h-3.5 w-3.5 stroke-[1.75]" />
                    Có biên bản thẩm định
                  </span>
                )}
                <span className="num text-xs text-muted bg-surface-low border border-hairline px-2.5 py-0.5 rounded-full">
                  #{auction.id.slice(0, 8)}
                </span>
              </div>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-ink leading-tight">
                  {auction.productTitle ?? 'Chưa có tiêu đề'}
                </h1>
                {isBidderUser && !isSeller && (isActive || isPending) && (
                  <button
                    type="button"
                    disabled={isTrackingWatch || Boolean(watchedAuctionIds[auction.id])}
                    onClick={() => void handleWatchAuction()}
                    className={`h-9 px-3.5 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 shrink-0 transition-colors ${
                      watchedAuctionIds[auction.id]
                        ? 'bg-primary-container/70 border-primary/30 text-primary cursor-default'
                        : 'bg-surface border-outline hover:border-primary hover:text-primary text-ink'
                    }`}
                  >
                    <Heart
                      className={`h-4 w-4 stroke-[1.75] ${
                        watchedAuctionIds[auction.id] ? 'fill-primary text-primary' : ''
                      }`}
                    />
                    <span>
                      {watchedAuctionIds[auction.id]
                        ? 'Đã quan tâm'
                        : isTrackingWatch
                        ? 'Đang lưu...'
                        : 'Quan tâm'}
                    </span>
                  </button>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-hairline">
              <h2 className="text-xs font-bold uppercase tracking-wider text-muted mb-3">
                Thông tin phiên đấu giá
              </h2>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-surface-low border border-hairline">
                  <dt className="text-muted">Mã phiên</dt>
                  <dd className="num text-xs sm:text-sm font-bold text-ink">
                    {auction.id.slice(0, 8)}...
                  </dd>
                </div>
                <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-surface-low border border-hairline">
                  <dt className="text-muted">Người bán</dt>
                  <dd className="font-bold text-ink truncate max-w-[180px]">
                    {publicSeller?.name ??
                      maskBidderId(auction.sellerId, currentUser?.id)}
                    {isSeller ? ' (Bạn)' : ''}
                  </dd>
                </div>
                <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-surface-low border border-hairline">
                  <dt className="text-muted">Thời gian mở</dt>
                  <dd className="num text-xs sm:text-sm font-semibold text-ink">
                    {auction.startTime
                      ? formatLocalTime(auction.startTime)
                      : 'Chưa xác định'}
                  </dd>
                </div>
                <div className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-surface-low border border-hairline">
                  <dt className="text-muted">Thời gian đóng</dt>
                  <dd className="num text-xs sm:text-sm font-semibold text-ink">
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
          />

          {product ? (
            <ProductDetailsTabs
              product={product}
              mode="compact"
              hideCompactTitle
            />
          ) : (
            auction.productId && (
              <div className="bg-surface border border-hairline rounded-2xl shadow-xs p-5 flex items-center justify-between gap-3">
                <span className="text-sm text-muted">
                  Xem đầy đủ mô tả, thông số và thông tin chi tiết sản phẩm.
                </span>
                <Link
                  to={`/products/${auction.productId}`}
                  className="inline-flex items-center gap-1.5 text-sm font-bold text-primary hover:underline shrink-0"
                >
                  <span>Xem chi tiết sản phẩm</span>
                  <ExternalLink className="h-4 w-4 stroke-[1.75]" />
                </Link>
              </div>
            )
          )}
        </div>

        {/* Right Column (5 cols): Sticky Live Bidding Cockpit (Countdown + BidBox + Live History) */}
        <div className="lg:col-span-5">
          <div className="lg:sticky lg:top-24 space-y-5">
            <section
              className={`bg-surface border border-hairline rounded-2xl shadow-md shadow-slate-900/5 p-6 space-y-5 ${
                isPriceUpdated ? 'flash' : ''
              }`}
            >
              {/* Status + Realtime Connection + Bid Count */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <AuctionStatusBadge status={auction.status} size="md" />
                <div className="flex items-center gap-3">
                  {isActive && (
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                        isRealtimeReady ? 'text-emerald-strong' : 'text-muted'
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
                  <span className="text-xs sm:text-sm text-muted">
                    Lượt đấu:{' '}
                    <strong className="num text-ink">{totalKnownBids}</strong>{' '}
                    lượt
                  </span>
                </div>
              </div>

              {/* Amber Countdown Hero Box */}
              <div className="bg-amber-soft border border-amber-border rounded-xl p-4 text-center space-y-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-strong">
                  <Clock className="h-3.5 w-3.5 stroke-[2]" />
                  <span>
                    {isActive
                      ? 'Thời gian còn lại trong phiên'
                      : isPending
                      ? 'Phiên sẽ mở sau'
                      : 'Trạng thái phiên đấu giá'}
                  </span>
                </span>

                <div>
                  {isActive && (
                    <CountdownTimer
                      variant="hero-blocks"
                      targetTime={auction.endTime}
                      onZero={handleCountdownZero}
                    />
                  )}
                  {isPending && (
                    <CountdownTimer
                      variant="hero-blocks"
                      targetTime={auction.startTime}
                      onZero={handleCountdownZero}
                    />
                  )}
                  {isEnded && (
                    <p className="text-base font-bold text-ink">
                      Phiên đã kết thúc
                    </p>
                  )}
                  {isInitializing && (
                    <p className="text-base font-bold text-amber-strong">
                      Đang khởi tạo phiên
                    </p>
                  )}
                  {isCancelled && (
                    <p className="text-base font-bold text-danger-strong">
                      Phiên đã bị hủy
                    </p>
                  )}
                </div>

                {(auction.softCloseWindowSeconds ?? 0) > 0 && (
                  <p
                    className="text-[11px] font-medium text-amber-strong/90 pt-1"
                    title="Cơ chế chống bắn tỉa (Soft-Close)"
                  >
                    Chống bắn tỉa: Tự gia hạn +{auction.softCloseExtendSeconds ?? auction.softCloseWindowSeconds}s khi có lượt đấu trong {auction.softCloseWindowSeconds}s cuối · Đã gia hạn{' '}
                    <strong className="num">
                      {auction.extensionCount ?? 0}/{auction.maxExtensions ?? 10}
                    </strong>{' '}
                    lần
                  </p>
                )}
              </div>

              {/* Deposit Status Banner (PENDING & ACTIVE) */}
              {depositRequired && (
                <div
                  className={`p-3.5 rounded-xl border text-xs sm:text-sm ${
                    hasHeldDeposit
                      ? 'bg-emerald-soft border-emerald-border text-emerald-strong'
                      : 'bg-surface-low border-hairline text-ink'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold">
                        {hasHeldDeposit
                          ? 'Đã nộp tiền cọc tham gia phiên'
                          : `Phiên yêu cầu đặt cọc (${effectiveDepositPercent || 5}%)`}
                      </p>
                      <p className="text-xs opacity-90 mt-0.5">
                        Tiền cọc:{' '}
                        <strong className="num">
                          {formatVnd(effectiveDepositAmount)}
                        </strong>
                        {!hasHeldDeposit &&
                          ' · Hoàn lại 100% nếu bạn không thắng'}
                      </p>
                    </div>

                    {canPrePayDeposit && (
                      <button
                        type="button"
                        onClick={() => setDepositModalOpen(true)}
                        className="px-3.5 py-2 rounded-lg bg-primary hover:bg-primary-hover text-white text-xs font-bold transition-colors shrink-0"
                      >
                        Nộp cọc ngay
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Current Price & Start/Increment Box */}
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-muted">
                      {isEnded ? 'Giá chốt phiên' : 'Giá đấu hiện tại'}
                    </p>
                    {isPriceUpdated && (
                      <span className="px-2 py-0.5 rounded-full bg-primary-container text-primary text-xs font-bold">
                        Vừa cập nhật
                      </span>
                    )}
                  </div>
                  <div className="num text-3xl sm:text-4xl leading-tight font-extrabold text-primary mt-1">
                    {formatVnd(
                      isEnded
                        ? auction.finalPrice ?? auction.currentPrice ?? '0'
                        : auction.currentPrice ?? '0'
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-surface-low border border-hairline">
                  <div>
                    <p className="text-xs text-muted">Giá khởi điểm</p>
                    <p className="num text-sm sm:text-base font-bold text-ink mt-0.5">
                      {formatVnd(auction.startingPrice ?? '0')}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted">Bước giá tối thiểu</p>
                    <p className="num text-sm sm:text-base font-bold text-ink mt-0.5">
                      +{formatVnd(auction.bidIncrement ?? '0')}
                    </p>
                  </div>
                </div>
              </div>

              {/* Leading / Ended Status Strip */}
              {!isEnded && isLeading && (
                <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-emerald-soft border border-emerald-border text-emerald-strong text-sm font-bold">
                  <UserCheck className="h-4 w-4 shrink-0 stroke-[2]" />
                  <span>Bạn đang dẫn đầu phiên đấu giá này</span>
                </div>
              )}

              {!isEnded && !isLeading && effectiveLeadingBidderId && (
                <div className="flex items-center justify-between p-3.5 rounded-xl bg-surface-low border border-hairline text-xs sm:text-sm">
                  <span className="text-muted">Người dẫn đầu hiện tại</span>
                  <span className="font-bold text-ink">
                    {maskBidderId(effectiveLeadingBidderId, currentUser?.id)}
                  </span>
                </div>
              )}

              {isEnded && (
                <div className="p-4 rounded-xl bg-surface-low border border-hairline space-y-2.5 text-xs sm:text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted">Người thắng cuộc</span>
                    <span className="font-bold text-ink inline-flex items-center gap-1.5">
                      <ShieldCheck className="h-4 w-4 text-emerald-strong stroke-[1.75]" />
                      <span>
                        {auction.winnerId
                          ? maskBidderId(auction.winnerId, currentUser?.id)
                          : 'Không có lượt đặt giá'}
                      </span>
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-hairline">
                    <span className="text-muted">Giá chiến thắng</span>
                    <span className="num font-extrabold text-primary text-base">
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
                depositRequired={depositRequired}
                hasDeposit={hasHeldDeposit}
                depositAmount={effectiveDepositAmount}
                onOpenDepositModal={() => setDepositModalOpen(true)}
                onBidSuccess={() => {
                  void refetchAuction();
                  void refetchBids();
                }}
                onOutbidRefetch={() => {
                  void refetchAuction();
                  void refetchBids();
                }}
              />

              {/* Live Bid History inside Cockpit */}
              <BidHistoryList
                embedded
                auctionId={auction.id}
                currentUserId={currentUser?.id}
                isEnded={isEnded}
                winnerId={auction.winnerId}
              />
            </section>
          </div>
        </div>
      </div>

      {/* Similar Auctions (USER -> AI /similar + fallback; Guest/SELLER -> same category; ADMIN -> hidden) */}
      {!isAdmin && (
        <div className="pt-4">
          <RecommendedAuctionsSection
            eyebrow={isBidderUser ? 'Gợi ý thông minh' : 'Khám phá thêm'}
            title={isBidderUser ? 'Phiên đấu giá tương tự' : 'Phiên cùng danh mục'}
            auctions={similarData?.auctions ?? []}
            source={similarData?.source ?? (isBidderUser ? 'content' : 'category')}
            scoresByAuctionId={similarData?.scoresByAuctionId}
            showMatchScore={isBidderUser}
            pageSize={4}
            isLoading={isLoadingSimilar}
            onCountdownZero={() => void refetchSimilar()}
          />
        </div>
      )}

      {!isAdmin && (
        <DepositPayModal
          isOpen={depositModalOpen}
          auctionId={auction.id}
          depositAmount={effectiveDepositAmount}
          depositPercent={effectiveDepositPercent || undefined}
          onClose={() => setDepositModalOpen(false)}
          onSuccess={() => {
            void refetchDepositStatus();
          }}
        />
      )}
    </div>
  );
};
