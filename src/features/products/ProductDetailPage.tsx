import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { useProduct } from './hooks/useProducts';
import { useAppSelector } from '@/store';
import { ProductGallery } from './components/ProductGallery';
import { ProductDetailsTabs } from './components/ProductDetailsTabs';
import { StatusBadge } from './components/StatusBadge';
import { ConditionBadge } from './components/ConditionBadge';
import { ApiError } from '@/api/client';
import { ErrorState, SellerInfoCard, Skeleton } from '@/components/common';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Clock,
  Edit,
  FileQuestion,
  Gavel,
  ShieldCheck,
  Tag,
} from 'lucide-react';

export const ProductDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const { user, isAuthenticated } = useAppSelector((state) => state.auth);
  const [dismissedToast, setDismissedToast] = useState(false);
  const [isDesktopLg, setIsDesktopLg] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(min-width: 1024px)').matches
      : true
  );
  const [measuredMoveLeft, setMeasuredMoveLeft] = useState<{
    productId: string;
    value: boolean;
  } | null>(null);
  const galleryRef = useRef<HTMLDivElement>(null);
  const detailsRef = useRef<HTMLDivElement>(null);

  const flashToast = (
    location.state as { toastMessage?: string } | null
  )?.toastMessage;

  const { data: product, isLoading, isError, error, refetch } = useProduct(id);
  const initialDetailsTab =
    location.hash === '#appraisal' ? 'appraisal' : 'description';

  useEffect(() => {
    if (location.hash === '#appraisal' && product?.appraisal?.documentUrl) {
      const el = document.getElementById('product-details-tabs');
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [location.hash, product?.appraisal?.documentUrl]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mql = window.matchMedia('(min-width: 1024px)');
    const handleChange = (event: MediaQueryListEvent) => {
      setIsDesktopLg(event.matches);
    };
    mql.addEventListener('change', handleChange);
    return () => mql.removeEventListener('change', handleChange);
  }, []);

  const currentProductId = product?.id;
  useEffect(() => {
    if (!isDesktopLg || !currentProductId || typeof ResizeObserver === 'undefined') {
      return;
    }

    const galleryEl = galleryRef.current;
    const detailsEl = detailsRef.current;
    if (!galleryEl || !detailsEl) {
      return;
    }

    const updatePlacement = () => {
      const galleryHeight = galleryEl.getBoundingClientRect().height;
      const detailsHeight = detailsEl.getBoundingClientRect().height;
      if (galleryHeight <= 0) return;

      setMeasuredMoveLeft((prev) => {
        const prevValue =
          prev && prev.productId === currentProductId ? prev.value : null;
        let nextValue: boolean;
        if (detailsHeight >= galleryHeight - 60) {
          nextValue = true;
        } else if (detailsHeight < galleryHeight - 100) {
          nextValue = false;
        } else {
          nextValue = prevValue ?? false;
        }

        if (prev && prev.productId === currentProductId && prev.value === nextValue) {
          return prev;
        }
        return { productId: currentProductId, value: nextValue };
      });
    };

    const observer = new ResizeObserver(updatePlacement);
    observer.observe(galleryEl);
    observer.observe(detailsEl);
    return () => observer.disconnect();
  }, [isDesktopLg, currentProductId]);

  const errorStatus =
    error instanceof ApiError
      ? error.statusCode
      : error && typeof error === 'object' && 'statusCode' in error
      ? (error as { statusCode?: number }).statusCode
      : error && typeof error === 'object' && 'response' in error
      ? (error as { response?: { status?: number } }).response?.status
      : undefined;

  const isNotFound =
    (error instanceof ApiError &&
      (error.statusCode === 404 || error.code === 'NOT_FOUND')) ||
    errorStatus === 404;

  const isSeller = user?.role === 'SELLER';
  const isOwner = Boolean(
    isAuthenticated && isSeller && product && user?.id === product.sellerId
  );
  const canModify = Boolean(
    isOwner &&
      product &&
      (product.status === 'DRAFT' || product.status === 'READY')
  );

  if (isLoading) {
    return (
      <div className="space-y-6 pb-12">
        <Skeleton className="h-4 w-48" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
          <div className="lg:col-span-7 space-y-3">
            <Skeleton className="aspect-[4/3] w-full rounded-lg" />
            <div className="flex gap-2.5">
              <Skeleton className="h-16 w-20 rounded-lg" />
              <Skeleton className="h-16 w-20 rounded-lg" />
              <Skeleton className="h-16 w-20 rounded-lg" />
            </div>
          </div>
          <div className="lg:col-span-5 space-y-5">
            <Skeleton className="h-6 w-36" />
            <Skeleton className="h-8 w-4/5" />
            <Skeleton className="h-36 w-full rounded-lg" />
          </div>
        </div>
      </div>
    );
  }

  if (isNotFound || (!product && !isLoading && !isError)) {
    return (
      <div className="max-w-md mx-auto my-12 p-8 text-center bg-surface border border-hairline rounded-2xl shadow-xs space-y-5">
        <div className="w-12 h-12 mx-auto rounded-xl bg-amber-soft border border-amber-border text-amber-strong flex items-center justify-center">
          <FileQuestion className="h-6 w-6 stroke-[1.5]" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-xl font-bold text-ink">Sản phẩm không tồn tại</h1>
          <p className="text-sm text-muted">
            Sản phẩm bạn đang tìm kiếm không tồn tại, đã bị xóa hoặc đường dẫn
            không hợp lệ.
          </p>
        </div>
        <Link
          to="/products"
          className="inline-flex items-center gap-2 h-11 px-5 bg-primary hover:bg-primary-hover text-white text-sm font-semibold rounded-lg transition-colors"
        >
          <ArrowLeft className="h-4 w-4 stroke-[1.5]" />
          <span>Quay lại danh sách sản phẩm</span>
        </Link>
      </div>
    );
  }

  if (isError || !product) {
    return (
      <div className="max-w-lg mx-auto my-12 space-y-4">
        <ErrorState
          title="Không thể tải thông tin sản phẩm"
          error={error}
          onRetry={() => void refetch()}
        />
        <div className="flex justify-center">
          <Link
            to="/products"
            className="h-9 px-4 rounded-lg border border-hairline bg-surface hover:border-ink text-xs font-semibold text-ink inline-flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>Về danh sách sản phẩm</span>
          </Link>
        </div>
      </div>
    );
  }

  const heuristicMoveLeft = Boolean(
    (product.description?.length ?? 0) > 350 ||
      (product.specifications?.length ?? 0) >= 3 ||
      (initialDetailsTab === 'appraisal' && Boolean(product.appraisal?.documentUrl))
  );
  const moveSecondaryToLeft =
    measuredMoveLeft && measuredMoveLeft.productId === product.id
      ? measuredMoveLeft.value
      : heuristicMoveLeft;

  const secondaryInfoBlocks = (
    <div className="space-y-5">
      <SellerInfoCard
        sellerId={product.sellerId}
        currentUserId={user?.id}
        compact
      />

      <div className="bg-surface-low border border-hairline rounded-2xl p-5 space-y-3 text-xs sm:text-sm text-muted">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="h-4 w-4 text-primary shrink-0 mt-0.5 stroke-[1.75]" />
          <div>
            <span className="font-bold text-ink">Quy chuẩn đấu giá:</span>
            <p className="mt-0.5">
              Sản phẩm cần ở trạng thái Sẵn sàng trước khi người bán mở phiên
              đấu giá trực tuyến.
            </p>
          </div>
        </div>

        {product.status === 'IN_AUCTION' && (
          <div className="flex items-start gap-2.5 pt-3 border-t border-hairline">
            <Clock className="h-4 w-4 text-danger-strong shrink-0 mt-0.5 stroke-[1.75]" />
            <div>
              <span className="font-bold text-danger-strong">
                Đang có phiên đấu giá:
              </span>
              <p className="mt-0.5">
                Sản phẩm này hiện đang được đấu giá trực tuyến. Bạn có thể tìm
                trong mục Đấu giá để tham gia.
              </p>
            </div>
          </div>
        )}
      </div>

      {canModify && (
        <div className="bg-surface border border-primary/40 rounded-2xl shadow-xs p-5 space-y-3.5">
          <span className="block text-xs font-bold uppercase tracking-wider text-primary">
            Thao tác của Người bán
          </span>
          <p className="text-sm text-muted leading-relaxed">
            Bạn là chủ sở hữu sản phẩm này. Bạn có thể cập nhật thông tin hoặc
            đưa sản phẩm lên sàn đấu giá.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <Link
              to={`/seller/products/${product.id}/edit`}
              className="h-11 px-4 rounded-xl border border-outline bg-surface hover:border-primary text-ink text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <Edit className="h-4 w-4 stroke-[1.75]" />
              <span>Sửa sản phẩm</span>
            </Link>

            {product.status === 'READY' ? (
              <Link
                to={`/seller/auctions/new?productId=${product.id}`}
                className="h-11 px-4 rounded-xl bg-primary hover:bg-primary-hover text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
              >
                <Gavel className="h-4 w-4 stroke-[1.75]" />
                <span>Tạo phiên đấu giá</span>
              </Link>
            ) : (
              <button
                type="button"
                disabled
                title="Sản phẩm cần ở trạng thái Sẵn sàng (Công khai lên sàn) trước khi tạo phiên đấu giá."
                className="h-11 px-4 rounded-xl bg-surface-container border border-hairline text-muted text-sm font-semibold flex items-center justify-center gap-2 cursor-not-allowed opacity-75"
              >
                <Gavel className="h-4 w-4 stroke-[1.5]" />
                <span>Tạo phiên đấu giá</span>
              </button>
            )}
          </div>

          {product.status === 'DRAFT' && (
            <p className="text-xs text-amber-strong bg-amber-soft border border-amber-border rounded-xl px-3.5 py-2.5 leading-relaxed">
              Sản phẩm đang ở trạng thái Bản nháp. Bấm{' '}
              <strong>Sửa sản phẩm</strong> và chọn{' '}
              <strong>Công khai lên sàn</strong> để mở phiên đấu giá.
            </p>
          )}
        </div>
      )}

      <div className="pt-1">
        <Link
          to="/products"
          className="inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-primary transition-colors"
        >
          <ArrowLeft className="h-4 w-4 stroke-[1.75]" />
          <span>Quay lại danh sách sản phẩm</span>
        </Link>
      </div>
    </div>
  );

  return (
    <div className="space-y-6 sm:space-y-8 pb-16">
      {flashToast && !dismissedToast && (
        <div
          className="flex items-center justify-between gap-3 p-4 rounded-xl bg-emerald-soft border border-emerald-border text-sm text-emerald-strong"
          role="status"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 stroke-[1.75]" />
            <span className="font-medium">{flashToast}</span>
          </div>
          <button
            type="button"
            onClick={() => setDismissedToast(true)}
            className="text-xs font-bold hover:underline"
          >
            Đóng
          </button>
        </div>
      )}

      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-xs sm:text-sm text-muted overflow-x-auto whitespace-nowrap py-1">
        <Link to="/" className="hover:text-ink transition-colors">
          Khám phá
        </Link>
        <ChevronRight className="h-3.5 w-3.5 shrink-0 stroke-[1.5]" />
        <Link to="/products" className="hover:text-ink transition-colors">
          Sản phẩm
        </Link>
        {product.category?.name && (
          <>
            <ChevronRight className="h-3.5 w-3.5 shrink-0 stroke-[1.5]" />
            <Link
              to={`/products?categoryId=${product.categoryId}`}
              className="hover:text-ink transition-colors"
            >
              {product.category.name}
            </Link>
          </>
        )}
        <ChevronRight className="h-3.5 w-3.5 shrink-0 stroke-[1.5]" />
        <span className="font-medium text-ink truncate max-w-xs">
          {product.title}
        </span>
      </nav>

      {/* Main 7/5 Adaptive Product Showcase */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        <div className="lg:col-span-7 space-y-6">
          <div ref={galleryRef}>
            <ProductGallery
              images={product.images}
              productTitle={product.title}
            />
          </div>

          {isDesktopLg && moveSecondaryToLeft && secondaryInfoBlocks}
        </div>

        <div className="lg:col-span-5 space-y-5">
          <div ref={detailsRef} className="space-y-5">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={product.status} size="md" />
                <ConditionBadge condition={product.condition} size="md" />
                {product.category?.name && (
                  <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-on-primary-container font-semibold bg-surface-low border border-primary/15 px-3 py-1 rounded-full">
                    <Tag className="h-3.5 w-3.5 text-primary stroke-[1.75]" />
                    {product.category.name}
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-[-0.02em] text-ink leading-tight">
                {product.title ?? 'Chưa có tiêu đề'}
              </h1>
            </div>

            <ProductDetailsTabs
              product={product}
              mode="full"
              initialTab={initialDetailsTab}
            />
          </div>

          {(!isDesktopLg || !moveSecondaryToLeft) && secondaryInfoBlocks}
        </div>
      </div>
    </div>
  );
};
