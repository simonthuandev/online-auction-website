import React from 'react';
import { Link } from 'react-router-dom';
import { useAppSelector } from '@/store';
import { useAuctions } from '@/features/auctions/hooks/useAuctions';
import { useProducts } from '@/features/products/hooks/useProducts';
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
      <section className="bg-surface border border-hairline rounded-lg p-6 sm:p-10 lg:p-12">
        <div className="max-w-2xl space-y-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted">
            Sàn đấu giá trực tuyến
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-[-0.02em] text-ink leading-tight">
            Đấu giá minh bạch theo thời gian thực.
          </h1>
          <p className="text-sm sm:text-base text-muted leading-relaxed">
            Theo dõi giá đặt theo từng giây, lịch sử trả giá công khai và thanh
            toán COD đơn giản cho mọi phiên thắng đấu giá trên AuctionHub.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              to="/auctions"
              className="h-11 px-5 rounded-lg bg-vermilion hover:bg-vermilion/90 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <Gavel className="h-4 w-4 stroke-[1.5]" />
              <span>Khám phá phiên đấu giá</span>
              <ArrowRight className="h-4 w-4 stroke-[1.5]" />
            </Link>
            <Link
              to="/products"
              className="h-11 px-5 rounded-lg bg-surface border border-hairline hover:border-ink text-ink text-sm font-medium inline-flex items-center gap-2 transition-colors"
            >
              <Package className="h-4 w-4 stroke-[1.5]" />
              <span>Duyệt sản phẩm</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Authenticated Session Quick Strip */}
      {isAuthenticated && user && (
        <section className="bg-surface border border-hairline rounded-lg p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <AppImage
              src={user.avatarUrl}
              alt={user.name || 'Người dùng'}
              variant="avatar"
              fallbackText={user.name || user.email}
              className="w-10 h-10 rounded-full object-cover border border-hairline shrink-0"
            />
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm sm:text-base font-semibold text-ink truncate">
                  Xin chào, {user.name || 'Người dùng'}
                </h2>
                <StatusBadge domain="role" status={user.role} />
              </div>
              <p className="text-xs text-muted truncate">{user.email}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              to="/profile"
              className="h-9 px-3.5 rounded-lg bg-surface border border-hairline hover:border-ink text-xs font-medium text-ink inline-flex items-center transition-colors"
            >
              Hồ sơ cá nhân
            </Link>
            <Link
              to="/orders"
              className="h-9 px-3.5 rounded-lg bg-ink hover:bg-ink/90 text-xs font-semibold text-white inline-flex items-center transition-colors"
            >
              Đơn hàng của tôi
            </Link>
            {user.role === 'SELLER' && (
              <Link
                to="/seller/products"
                className="h-9 px-3.5 rounded-lg bg-stone border border-hairline hover:border-ink text-xs font-semibold text-ink inline-flex items-center transition-colors"
              >
                Kênh người bán
              </Link>
            )}
            {user.role === 'ADMIN' && (
              <Link
                to="/admin"
                className="h-9 px-3.5 rounded-lg bg-stone border border-hairline hover:border-ink text-xs font-semibold text-vermilion inline-flex items-center transition-colors"
              >
                Quản trị
              </Link>
            )}
          </div>
        </section>
      )}

      {/* Featured Live Auctions */}
      <section className="space-y-5">
        <div className="flex items-end justify-between gap-4 pb-4 border-b border-hairline">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-muted">
              Sàn trực tiếp
            </p>
            <h2 className="text-xl sm:text-2xl font-bold tracking-[-0.02em] text-ink mt-0.5">
              Phiên đấu giá đang diễn ra
            </h2>
          </div>
          <Link
            to="/auctions"
            className="text-sm font-semibold text-vermilion hover:underline inline-flex items-center gap-1 whitespace-nowrap"
          >
            <span>Xem tất cả</span>
            <ArrowRight className="h-4 w-4 stroke-[1.5]" />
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
                className="h-9 px-4 rounded-lg bg-ink hover:bg-ink/90 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors"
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
                className="bg-surface border border-hairline rounded-lg overflow-hidden flex flex-col hover:border-ink transition-colors"
              >
                <Link
                  to={`/auctions/${auction.id}`}
                  className="relative aspect-[4/3] bg-stone border-b border-hairline overflow-hidden block"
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
                      <span className="text-muted">Còn lại</span>
                      <CountdownTimer
                        targetTime={auction.endTime}
                        size="sm"
                        className="num font-semibold"
                        onZero={() => void refetchAuctions()}
                      />
                    </div>
                    <h3 className="text-sm font-semibold text-ink line-clamp-2 leading-snug">
                      <Link
                        to={`/auctions/${auction.id}`}
                        className="hover:text-vermilion transition-colors"
                      >
                        {auction.productTitle ?? 'Chưa có tiêu đề'}
                      </Link>
                    </h3>
                  </div>

                  <div className="pt-3 border-t border-hairline space-y-3">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-xs text-muted">Giá hiện tại</span>
                      <span className="num text-base font-bold text-ink">
                        {formatVnd(auction.currentPrice ?? '0')}
                      </span>
                    </div>
                    <Link
                      to={`/auctions/${auction.id}`}
                      className="w-full h-10 rounded-lg bg-vermilion hover:bg-vermilion/90 text-white text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <span>Vào phòng đấu giá</span>
                      <ArrowRight className="w-4 h-4 stroke-[1.5]" />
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
            <p className="text-xs font-semibold uppercase tracking-widest text-muted">
              Kho sản phẩm công khai
            </p>
            <h2 className="text-xl sm:text-2xl font-bold tracking-[-0.02em] text-ink mt-0.5">
              Sản phẩm nổi bật
            </h2>
          </div>
          <Link
            to="/products"
            className="text-sm font-semibold text-vermilion hover:underline inline-flex items-center gap-1 whitespace-nowrap"
          >
            <span>Xem tất cả</span>
            <ArrowRight className="h-4 w-4 stroke-[1.5]" />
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
