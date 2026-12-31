import React from 'react';
import { Link } from 'react-router-dom';
import { useAppSelector } from '@/store';
import { useAuctions } from '@/features/auctions/hooks/useAuctions';
import { useProducts } from '@/features/products/hooks/useProducts';
import { useForMeRecommendations } from '@/features/ai/hooks/useAiRecommendations';
import { RecommendedAuctionsSection } from '@/features/ai/components/RecommendedAuctionsSection';
import { ProductCard } from '@/features/products/components/ProductCard';
import { CountdownTimer } from '@/features/auctions/components/CountdownTimer';
import { formatVnd } from '@/lib/money';
import {
  AppImage,
  EmptyState,
  ErrorState,
  SkeletonCard,
  StatusBadge,
} from '@/components/common';
import { ArrowRight, Gavel, Package } from 'lucide-react';

export const HomePage: React.FC = () => {
  const { user, isAuthenticated } = useAppSelector((state) => state.auth);
  const isBidderUser = Boolean(isAuthenticated && user?.role === 'USER');

  const {
    data: forMeData,
    isLoading: isLoadingForMe,
    refetch: refetchForMe,
  } = useForMeRecommendations({
    enabled: isBidderUser,
    userId: user?.id,
    limit: 12,
  });

  const {
    data: auctionPage,
    isLoading: isLoadingAuctions,
    isError: isAuctionsError,
    error: auctionsError,
    refetch: refetchAuctions,
  } = useAuctions({ page: 1, pageSize: 4, status: 'ACTIVE' });

  const {
    data: productPage,
    isLoading: isLoadingProducts,
    isError: isProductsError,
    error: productsError,
    refetch: refetchProducts,
  } = useProducts({ page: 1, pageSize: 4 });

  const liveAuctions = auctionPage?.items ?? [];
  const featuredProducts = productPage?.items ?? [];

  return (
    <div className="space-y-10 pb-12">
      {/* Editorial Marketplace Hero */}
      <section className="bg-surface border border-hairline rounded-2xl shadow-xs p-6 sm:p-10 lg:p-12">
        <div className="max-w-2xl space-y-5">
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-primary-container text-on-primary-container text-xs font-bold uppercase tracking-wider">
            Sàn đấu giá trực tuyến
          </span>
          <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-[-0.02em] text-ink leading-tight">
            Đấu giá minh bạch theo thời gian thực.
          </h1>
          <p className="text-base sm:text-lg text-muted leading-relaxed">
            Theo dõi giá đặt theo từng giây, lịch sử trả giá công khai và thanh
            toán COD hoặc VNPay rõ ràng cho mọi phiên thắng đấu giá trên AuctionHub.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to="/auctions"
              className="h-12 px-6 rounded-xl bg-primary hover:bg-primary-hover text-white text-base font-bold inline-flex items-center gap-2 transition-colors shadow-xs"
            >
              <Gavel className="h-4 w-4 stroke-[1.75]" />
              <span>Khám phá phiên đấu giá</span>
              <ArrowRight className="h-4 w-4 stroke-[1.75]" />
            </Link>
            <Link
              to="/products"
              className="h-12 px-6 rounded-xl bg-surface-low border border-primary/15 hover:bg-primary-container text-on-primary-container text-base font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <Package className="h-4 w-4 stroke-[1.75]" />
              <span>Duyệt sản phẩm</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Authenticated Session Quick Strip */}
      {isAuthenticated && user && (
        <section className="bg-surface border border-hairline rounded-2xl shadow-xs p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <AppImage
              src={user.avatarUrl}
              alt={user.name || 'Người dùng'}
              variant="avatar"
              fallbackText={user.name || user.email}
              className="w-11 h-11 rounded-full object-cover border border-outline shrink-0"
            />
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-ink truncate">
                  Xin chào, {user.name || 'Người dùng'}
                </h2>
                <StatusBadge domain="role" status={user.role} />
              </div>
              <p className="text-xs sm:text-sm text-muted truncate">{user.email}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Link
              to="/profile"
              className="h-10 px-4 rounded-lg bg-surface border border-outline hover:border-primary text-xs sm:text-sm font-semibold text-ink inline-flex items-center transition-colors"
            >
              Hồ sơ cá nhân
            </Link>
            {user.role !== 'ADMIN' && (
              <Link
                to="/orders"
                className="h-10 px-4 rounded-lg bg-primary hover:bg-primary-hover text-xs sm:text-sm font-semibold text-white inline-flex items-center transition-colors"
              >
                Đơn hàng của tôi
              </Link>
            )}
            {user.role === 'SELLER' && (
              <Link
                to="/seller/products"
                className="h-10 px-4 rounded-lg bg-surface-low border border-primary/20 hover:bg-primary-container text-xs sm:text-sm font-semibold text-on-primary-container inline-flex items-center transition-colors"
              >
                Kênh người bán
              </Link>
            )}
            {user.role === 'ADMIN' && (
              <Link
                to="/admin"
                className="h-10 px-4 rounded-lg bg-danger-soft border border-danger-border hover:bg-danger-soft/80 text-xs sm:text-sm font-semibold text-danger-strong inline-flex items-center transition-colors"
              >
                Quản trị
              </Link>
            )}
          </div>
        </section>
      )}

      {/* AI Personalized Recommendations (USER only) */}
      {isBidderUser && (
        <RecommendedAuctionsSection
          eyebrow="Đề xuất thông minh"
          title="Dành cho bạn"
          auctions={forMeData?.auctions ?? []}
          source={forMeData?.source ?? 'hybrid'}
          scoresByAuctionId={forMeData?.scoresByAuctionId}
          showMatchScore
          pageSize={4}
          viewAllHref="/recommendations"
          viewAllLabel="Xem chi tiết đề xuất"
          isLoading={isLoadingForMe}
          onCountdownZero={() => void refetchForMe()}
        />
      )}

      {/* Featured Live Auctions */}
      <section className="space-y-5">
        <div className="flex items-end justify-between gap-4 pb-4 border-b border-hairline">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-primary">
              Sàn trực tiếp
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-ink mt-0.5">
              Phiên đấu giá đang diễn ra
            </h2>
          </div>
          <Link
            to="/auctions"
            className="text-sm sm:text-base font-semibold text-primary hover:underline inline-flex items-center gap-1 whitespace-nowrap"
          >
            <span>Xem tất cả</span>
            <ArrowRight className="h-4 w-4 stroke-[1.75]" />
          </Link>
        </div>

        {isLoadingAuctions ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {Array.from({ length: 4 }).map((_, idx) => (
              <SkeletonCard key={idx} />
            ))}
          </div>
        ) : isAuctionsError ? (
          <ErrorState
            title="Không thể tải phiên đấu giá"
            error={auctionsError}
            onRetry={() => void refetchAuctions()}
          />
        ) : liveAuctions.length === 0 ? (
          <EmptyState
            title="Chưa có phiên đấu giá đang diễn ra"
            description="Hiện chưa có phiên đấu giá trực tiếp nào. Bạn có thể xem toàn bộ phiên sắp mở hoặc đã kết thúc."
            action={
              <Link
                to="/auctions"
                className="h-11 px-5 rounded-lg bg-primary hover:bg-primary-hover text-white text-sm font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <span>Xem danh sách đấu giá</span>
                <ArrowRight className="h-4 w-4 stroke-[1.5]" />
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {liveAuctions.map((auction) => (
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
                      <span className="text-muted font-medium">Còn lại</span>
                      <CountdownTimer
                        targetTime={auction.endTime}
                        size="sm"
                        className="num font-semibold"
                        onZero={() => void refetchAuctions()}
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
                        Giá hiện tại
                      </span>
                      <span className="num text-lg font-extrabold text-primary">
                        {formatVnd(auction.currentPrice ?? '0')}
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
            ))}
          </div>
        )}
      </section>

      {/* Featured Products */}
      <section className="space-y-5">
        <div className="flex items-end justify-between gap-4 pb-4 border-b border-hairline">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-primary">
              Kho sản phẩm công khai
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-ink mt-0.5">
              Sản phẩm nổi bật
            </h2>
          </div>
          <Link
            to="/products"
            className="text-sm sm:text-base font-semibold text-primary hover:underline inline-flex items-center gap-1 whitespace-nowrap"
          >
            <span>Xem tất cả</span>
            <ArrowRight className="h-4 w-4 stroke-[1.75]" />
          </Link>
        </div>

        {isLoadingProducts ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {Array.from({ length: 4 }).map((_, idx) => (
              <SkeletonCard key={idx} />
            ))}
          </div>
        ) : isProductsError ? (
          <ErrorState
            title="Không thể tải danh sách sản phẩm"
            error={productsError}
            onRetry={() => void refetchProducts()}
          />
        ) : featuredProducts.length === 0 ? (
          <EmptyState
            title="Chưa có sản phẩm công khai"
            description="Hiện tại chưa có sản phẩm nào sẵn sàng trên sàn."
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {featuredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
