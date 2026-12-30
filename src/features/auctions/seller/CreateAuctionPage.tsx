import React, { useCallback, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ApiError } from '@/api/client';
import { productApi } from '@/api/product.api';
import { auctionApi } from '@/api/auction.api';
import type { Product } from '@/contracts/api.generated';
import {
  PRODUCT_QUERY_KEYS,
  useSellerProducts,
} from '@/features/products/hooks/useProducts';
import { AUCTION_QUERY_KEYS } from '../hooks/useAuctions';
import { formatVnd } from '@/lib/money';
import { toUtcIso } from '@/lib/time';
import { generateIdempotencyKey } from '@/lib/idempotency';
import {
  calculateFourTierDeposit,
  formatDatetimeLocal,
  validateAuctionPrices,
  validateAuctionTime,
} from '../utils/auctionHelpers';
import { ConditionBadge } from '@/features/products/components/ConditionBadge';
import { StatusBadge } from '@/features/products/components/StatusBadge';
import { AppImage, Skeleton, getStatusMeta } from '@/components/common';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Clock,
  Gavel,
  Package,
  RefreshCw,
  Search,
  Zap,
} from 'lucide-react';

function getCreateAuctionErrorInfo(err: unknown): {
  status?: number;
  message?: string;
} {
  if (err instanceof ApiError) {
    return { status: err.statusCode, message: err.message };
  }
  if (err && typeof err === 'object') {
    const axiosLike = err as {
      statusCode?: number;
      response?: { status?: number; data?: { message?: string } };
      message?: string;
    };
    return {
      status: axiosLike.statusCode ?? axiosLike.response?.status,
      message: axiosLike.response?.data?.message ?? axiosLike.message,
    };
  }
  return {};
}

export const CreateAuctionPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const productIdFromUrl = searchParams.get('productId');

  const { data: readyProductsPage, isLoading: isLoadingReadyProducts } =
    useSellerProducts({ status: 'READY', pageSize: 50 });

  const { data: initialProduct, isLoading: isLoadingInitialProduct } =
    useQuery({
      queryKey: ['product', 'detail', productIdFromUrl],
      queryFn: () =>
        productIdFromUrl ? productApi.getProduct(productIdFromUrl) : null,
      enabled: Boolean(productIdFromUrl),
      staleTime: 1000 * 30,
    });

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [prevInitialProduct, setPrevInitialProduct] = useState<
    Product | null | undefined
  >(undefined);

  if (initialProduct !== prevInitialProduct) {
    setPrevInitialProduct(initialProduct);
    if (initialProduct?.status === 'READY' && !selectedProduct) {
      setSelectedProduct(initialProduct);
    }
  }

  const [startingPrice, setStartingPrice] = useState<string>('1000000');
  const [bidIncrement, setBidIncrement] = useState<string>('50000');

  const [startTime, setStartTime] = useState<string>(() =>
    formatDatetimeLocal(new Date(Date.now() + 60 * 1000))
  );
  const [endTime, setEndTime] = useState<string>(() =>
    formatDatetimeLocal(new Date(Date.now() + 24 * 3600 * 1000))
  );

  const [productSearch, setProductSearch] = useState<string>('');
  const [requireDeposit, setRequireDeposit] = useState<boolean>(true);
  const [enableSoftClose, setEnableSoftClose] = useState<boolean>(true);
  const [softCloseWindowSeconds, setSoftCloseWindowSeconds] = useState<string>('120');
  const [softCloseExtendSeconds, setSoftCloseExtendSeconds] = useState<string>('120');
  const [maxExtensions, setMaxExtensions] = useState<string>('10');
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() =>
    generateIdempotencyKey()
  );

  const depositPreview = useMemo(
    () => calculateFourTierDeposit(startingPrice),
    [startingPrice]
  );

  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const readyProducts = useMemo(() => {
    const list = readyProductsPage?.items ?? [];
    if (!productSearch.trim()) return list;
    const q = productSearch.toLowerCase().trim();
    return list.filter((p) => (p.title ?? '').toLowerCase().includes(q));
  }, [readyProductsPage?.items, productSearch]);

  const handleStartingPriceChange = (val: string) => {
    const cleaned = val.replace(/\D/g, '');
    setStartingPrice(cleaned);
    setErrorMessage(null);
    setIdempotencyKey(generateIdempotencyKey());
  };

  const handleBidIncrementChange = (val: string) => {
    const cleaned = val.replace(/\D/g, '');
    setBidIncrement(cleaned);
    setErrorMessage(null);
    setIdempotencyKey(generateIdempotencyKey());
  };

  const handlePresetStartTime = (minutesFromNow: number) => {
    const target = new Date(Date.now() + minutesFromNow * 60 * 1000);
    setStartTime(formatDatetimeLocal(target));
    setErrorMessage(null);
    setIdempotencyKey(generateIdempotencyKey());
  };

  const handlePresetEndTime = (minutesFromStart: number) => {
    const baseMs = startTime ? new Date(startTime).getTime() : Date.now();
    const target = new Date(baseMs + minutesFromStart * 60 * 1000);
    setEndTime(formatDatetimeLocal(target));
    setErrorMessage(null);
    setIdempotencyKey(generateIdempotencyKey());
  };

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (isSubmitting) return;

      setErrorMessage(null);

      if (!selectedProduct) {
        setErrorMessage('Vui lòng chọn một sản phẩm ở trạng thái Sẵn sàng.');
        return;
      }

      if (selectedProduct.status !== 'READY') {
        setErrorMessage(
          `Sản phẩm "${selectedProduct.title ?? ''}" hiện ở trạng thái ${
            getStatusMeta('product', selectedProduct.status).label
          }. Chỉ có thể tạo phiên đấu giá cho sản phẩm Sẵn sàng.`
        );
        return;
      }

      const priceValidation = validateAuctionPrices(
        startingPrice,
        bidIncrement
      );
      if (!priceValidation.isValid) {
        setErrorMessage(priceValidation.error || 'Giá tiền không hợp lệ.');
        return;
      }

      const timeValidation = validateAuctionTime(startTime, endTime);
      if (!timeValidation.isValid) {
        setErrorMessage(
          timeValidation.error || 'Thời gian phiên đấu giá không hợp lệ.'
        );
        return;
      }

      setIsSubmitting(true);

      try {
        const parsedWindow = enableSoftClose
          ? Math.max(0, Math.min(600, parseInt(softCloseWindowSeconds, 10) || 0))
          : 0;
        const parsedExtend = enableSoftClose
          ? Math.max(0, Math.min(600, parseInt(softCloseExtendSeconds, 10) || 0))
          : 0;
        const parsedMaxExt = enableSoftClose
          ? Math.max(0, Math.min(50, parseInt(maxExtensions, 10) || 0))
          : 0;

        const payload = {
          productId: selectedProduct.id,
          startingPrice,
          bidIncrement,
          startTime: toUtcIso(startTime),
          endTime: toUtcIso(endTime),
          requireDeposit,
          softCloseWindowSeconds: parsedWindow,
          softCloseExtendSeconds: parsedExtend,
          maxExtensions: parsedMaxExt,
        };

        const createdAuction = await auctionApi.createAuction(
          payload,
          idempotencyKey
        );

        void queryClient.invalidateQueries({
          queryKey: AUCTION_QUERY_KEYS.sellerAll,
        });
        void queryClient.invalidateQueries({
          queryKey: AUCTION_QUERY_KEYS.lists(),
        });
        void queryClient.invalidateQueries({
          queryKey: PRODUCT_QUERY_KEYS.sellerAll,
        });

        toast.success('Đã gửi yêu cầu khởi tạo phiên đấu giá!');
        navigate(`/auctions/${createdAuction.id}`);
      } catch (err: unknown) {
        const { status, message: beMessage } = getCreateAuctionErrorInfo(err);
        let friendlyMsg: string;

        if (status === 409) {
          friendlyMsg =
            beMessage ||
            'Sản phẩm này đã có phiên đấu giá đang diễn ra hoặc đang trong quá trình khởi tạo. Vui lòng chọn sản phẩm khác.';
        } else if (status === 400) {
          friendlyMsg =
            beMessage ||
            'Thông tin phiên đấu giá không hợp lệ. Vui lòng kiểm tra lại giá và thời gian.';
        } else if (status === 403) {
          friendlyMsg =
            beMessage ||
            'Bạn không có quyền tạo phiên đấu giá cho sản phẩm này.';
        } else {
          friendlyMsg =
            beMessage ||
            'Không thể kết nối đến máy chủ. Vui lòng bấm thử lại.';
        }

        setErrorMessage(friendlyMsg);
        toast.error(friendlyMsg);
      } finally {
        setIsSubmitting(false);
      }
    },
    [
      isSubmitting,
      selectedProduct,
      startingPrice,
      bidIncrement,
      startTime,
      endTime,
      idempotencyKey,
      requireDeposit,
      enableSoftClose,
      softCloseWindowSeconds,
      softCloseExtendSeconds,
      maxExtensions,
      navigate,
      queryClient,
    ]
  );

  const selectedThumb =
    selectedProduct?.images?.find((i) => i.isPrimary)?.url ||
    selectedProduct?.images?.[0]?.url;

  return (
    <div className="max-w-[1200px] mx-auto space-y-6 pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-hairline">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-muted mb-1">
            Kênh người bán
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-ink">
            Khởi tạo phiên đấu giá
          </h1>
          <p className="text-sm text-muted mt-1">
            Chọn sản phẩm ở trạng thái Sẵn sàng và thiết lập mức giá, khung thời
            gian diễn ra phiên.
          </p>
        </div>

        <Link
          to="/seller/products"
          className="h-10 px-4 rounded-xl border border-hairline bg-surface hover:border-ink/40 text-xs sm:text-sm font-semibold text-ink inline-flex items-center gap-1.5 transition-colors self-start sm:self-auto"
        >
          <ArrowLeft className="h-4 w-4 stroke-[1.75]" />
          <span>Sản phẩm của tôi</span>
        </Link>
      </div>

      {/* Warning if URL product exists but is not READY */}
      {initialProduct && initialProduct.status !== 'READY' && (
        <div
          className="flex items-start gap-3 p-4 bg-amber-soft border border-amber-border rounded-2xl text-ink"
          role="status"
        >
          <AlertTriangle className="h-5 w-5 text-amber-strong shrink-0 mt-0.5 stroke-[1.75]" />
          <div>
            <h2 className="font-semibold text-sm text-amber-strong">
              Sản phẩm &ldquo;{initialProduct.title}&rdquo; chưa sẵn sàng
            </h2>
            <p className="text-xs sm:text-sm text-muted mt-1">
              Sản phẩm này hiện đang ở trạng thái{' '}
              <strong className="text-ink">
                {getStatusMeta('product', initialProduct.status).label}
              </strong>
              . Chỉ sản phẩm ở trạng thái Sẵn sàng mới có thể mở phiên đấu giá.
            </p>
          </div>
        </div>
      )}

      {/* Error Banner */}
      {errorMessage && (
        <div
          className="flex items-start gap-3 p-4 bg-danger-soft border border-danger-border rounded-2xl text-danger-strong"
          role="alert"
        >
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5 stroke-[1.75]" />
          <div className="flex-1 text-sm">
            <h2 className="font-semibold">Không thể tạo phiên đấu giá</h2>
            <p className="mt-0.5">{errorMessage}</p>
          </div>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
      >
        {/* Left Column (5 cols): Sticky Product Selection & Summary */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-4">
          {selectedProduct ? (
            <div className="bg-surface border border-hairline rounded-2xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-hairline flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-ink">
                  Sản phẩm đã chọn
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedProduct(null)}
                  className="text-xs sm:text-sm font-semibold text-primary hover:underline"
                >
                  Đổi sản phẩm
                </button>
              </div>

              <div className="aspect-[4/3] bg-surface-low border-b border-hairline overflow-hidden">
                <AppImage
                  src={selectedThumb}
                  alt={selectedProduct.title ?? 'Sản phẩm'}
                  variant="product"
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="p-5 space-y-3">
                <h2 className="text-base font-bold text-ink leading-snug">
                  {selectedProduct.title ?? 'Chưa có tiêu đề'}
                </h2>
                <div className="border-t border-hairline pt-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted">Danh mục</span>
                    <span className="font-medium text-ink">
                      {selectedProduct.category?.name ?? 'Chưa phân loại'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted">Tình trạng</span>
                    <ConditionBadge
                      condition={selectedProduct.condition}
                      size="sm"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted">Trạng thái</span>
                    <StatusBadge status={selectedProduct.status} size="sm" />
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-surface border border-hairline rounded-2xl p-5 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-ink">
                  Chọn sản phẩm Sẵn sàng <span className="text-danger-strong">*</span>
                </h2>
                <p className="text-xs sm:text-sm text-muted mt-0.5">
                  Chỉ hiển thị các sản phẩm đã sẵn sàng để đấu giá.
                </p>
              </div>

              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted stroke-[1.5]" />
                <input
                  type="text"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Tìm theo tên sản phẩm..."
                  className="w-full h-10 pl-9 pr-3 bg-surface-low border border-hairline rounded-xl text-sm text-ink placeholder:text-muted focus:bg-surface focus:border-primary outline-none transition-colors"
                />
              </div>

              {isLoadingReadyProducts || isLoadingInitialProduct ? (
                <div className="space-y-2.5">
                  {[1, 2, 3].map((n) => (
                    <Skeleton key={n} className="h-16 w-full rounded-xl" />
                  ))}
                </div>
              ) : readyProducts.length === 0 ? (
                <div className="p-6 text-center bg-surface-low border border-dashed border-hairline rounded-xl space-y-2.5">
                  <Package className="h-7 w-7 mx-auto text-muted stroke-[1.5]" />
                  <p className="text-sm font-semibold text-ink">
                    Không có sản phẩm nào ở trạng thái Sẵn sàng
                  </p>
                  <p className="text-xs text-muted">
                    Bạn cần có ít nhất một sản phẩm đã thêm ảnh chính và chuyển
                    sang Sẵn sàng.
                  </p>
                  <Link
                    to="/seller/products/new"
                    className="inline-flex items-center justify-center h-10 px-4 bg-primary hover:bg-primary-hover text-white text-sm font-semibold rounded-xl transition-colors"
                  >
                    Tạo sản phẩm mới
                  </Link>
                </div>
              ) : (
                <div className="space-y-2 max-h-80 overflow-y-auto custom-scrollbar pr-1">
                  {readyProducts.map((prod) => {
                    const thumb =
                      prod.images?.find((i) => i.isPrimary)?.url ||
                      prod.images?.[0]?.url;

                    return (
                      <button
                        key={prod.id}
                        type="button"
                        onClick={() => {
                          setSelectedProduct(prod);
                          setErrorMessage(null);
                          setIdempotencyKey(generateIdempotencyKey());
                        }}
                        className="w-full flex items-center gap-3 p-2.5 bg-surface border border-hairline rounded-xl hover:border-primary transition-colors text-left"
                      >
                        <div className="h-12 w-14 rounded-lg bg-surface-low border border-hairline overflow-hidden shrink-0">
                          <AppImage
                            src={thumb}
                            alt={prod.title ?? 'Sản phẩm'}
                            variant="product"
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div className="flex-1 min-w-0 space-y-1">
                          <h3 className="text-xs font-semibold text-ink truncate">
                            {prod.title ?? 'Chưa có tiêu đề'}
                          </h3>
                          <ConditionBadge
                            condition={prod.condition}
                            size="sm"
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column (7 cols): Pricing & Schedule Configuration */}
        <div className="lg:col-span-7 bg-surface border border-hairline rounded-2xl p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="text-lg font-bold text-ink">
              Thiết lập giá &amp; thời gian phiên
            </h2>
            <p className="text-xs sm:text-sm text-muted mt-0.5">
              Giá tiền nhập bằng số nguyên VND; thời gian gửi lên hệ thống tự
              động chuyển sang UTC.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            {/* Starting Price */}
            <div className="space-y-2">
              <label
                htmlFor="starting-price-input"
                className="text-sm font-semibold text-ink flex items-center justify-between gap-2"
              >
                <span>
                  Giá khởi điểm <span className="text-danger-strong">*</span>
                </span>
                <span className="num text-xs sm:text-sm font-bold text-primary">
                  {formatVnd(startingPrice || '0')}
                </span>
              </label>

              <div className="relative">
                <input
                  id="starting-price-input"
                  type="text"
                  inputMode="numeric"
                  value={startingPrice}
                  onChange={(e) => handleStartingPriceChange(e.target.value)}
                  placeholder="1000000"
                  className="num w-full h-11 pl-3.5 pr-9 bg-surface border border-hairline rounded-xl text-sm font-semibold text-ink focus:outline-none focus:border-primary transition-colors"
                />
                <span className="num absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-muted">
                  ₫
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {['500000', '1000000', '5000000', '10000000'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => handleStartingPriceChange(preset)}
                    className={`num px-2.5 py-1 text-xs rounded-lg border transition-colors ${
                      startingPrice === preset
                        ? 'border-primary bg-primary-container/60 font-semibold text-primary'
                        : 'border-hairline bg-surface-low text-ink hover:border-ink/40'
                    }`}
                  >
                    {formatVnd(preset)}
                  </button>
                ))}
              </div>
            </div>

            {/* Bid Increment */}
            <div className="space-y-2">
              <label
                htmlFor="bid-increment-input"
                className="text-sm font-semibold text-ink flex items-center justify-between gap-2"
              >
                <span>
                  Bước giá tối thiểu <span className="text-danger-strong">*</span>
                </span>
                <span className="num text-xs sm:text-sm font-bold text-emerald-strong">
                  +{formatVnd(bidIncrement || '0')}
                </span>
              </label>

              <div className="relative">
                <input
                  id="bid-increment-input"
                  type="text"
                  inputMode="numeric"
                  value={bidIncrement}
                  onChange={(e) => handleBidIncrementChange(e.target.value)}
                  placeholder="50000"
                  className="num w-full h-11 pl-3.5 pr-9 bg-surface border border-hairline rounded-xl text-sm font-semibold text-ink focus:outline-none focus:border-primary transition-colors"
                />
                <span className="num absolute right-3.5 top-1/2 -translate-y-1/2 text-xs text-muted">
                  ₫
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {['50000', '100000', '200000', '500000'].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => handleBidIncrementChange(preset)}
                    className={`num px-2.5 py-1 text-xs rounded-lg border transition-colors ${
                      bidIncrement === preset
                        ? 'border-primary bg-primary-container/60 font-semibold text-primary'
                        : 'border-hairline bg-surface-low text-ink hover:border-ink/40'
                    }`}
                  >
                    +{formatVnd(preset)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="border-t border-hairline pt-5 space-y-5">
            {/* Start Time */}
            <div className="space-y-2">
              <label
                htmlFor="start-time-input"
                className="text-sm font-semibold text-ink flex items-center gap-1.5"
              >
                <Calendar className="h-4 w-4 text-muted stroke-[1.5]" />
                <span>
                  Thời gian bắt đầu (GMT+7){' '}
                  <span className="text-danger-strong">*</span>
                </span>
              </label>

              <input
                id="start-time-input"
                type="datetime-local"
                value={startTime}
                onChange={(e) => {
                  setStartTime(e.target.value);
                  setErrorMessage(null);
                  setIdempotencyKey(generateIdempotencyKey());
                }}
                className="num w-full h-11 px-3.5 bg-surface border border-hairline rounded-xl text-sm text-ink focus:outline-none focus:border-primary transition-colors"
              />

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-muted font-medium inline-flex items-center gap-1">
                  <Zap className="h-3.5 w-3.5 text-amber-strong stroke-[1.75]" />
                  <span>Chọn nhanh:</span>
                </span>
                <button
                  type="button"
                  onClick={() => handlePresetStartTime(1)}
                  className="px-3 py-1 text-xs font-medium bg-surface-low border border-hairline hover:border-ink/40 text-ink rounded-lg transition-colors"
                >
                  +1 phút
                </button>
                <button
                  type="button"
                  onClick={() => handlePresetStartTime(5)}
                  className="px-3 py-1 text-xs font-medium bg-surface-low border border-hairline hover:border-ink/40 text-ink rounded-lg transition-colors"
                >
                  +5 phút
                </button>
              </div>
            </div>

            {/* End Time */}
            <div className="space-y-2">
              <label
                htmlFor="end-time-input"
                className="text-sm font-semibold text-ink flex items-center gap-1.5"
              >
                <Clock className="h-4 w-4 text-muted stroke-[1.5]" />
                <span>
                  Thời gian kết thúc (GMT+7){' '}
                  <span className="text-danger-strong">*</span>
                </span>
              </label>

              <input
                id="end-time-input"
                type="datetime-local"
                value={endTime}
                onChange={(e) => {
                  setEndTime(e.target.value);
                  setErrorMessage(null);
                  setIdempotencyKey(generateIdempotencyKey());
                }}
                className="num w-full h-11 px-3.5 bg-surface border border-hairline rounded-xl text-sm text-ink focus:outline-none focus:border-primary transition-colors"
              />

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-muted font-medium inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-muted stroke-[1.5]" />
                  <span>Thời lượng:</span>
                </span>
                <button
                  type="button"
                  onClick={() => handlePresetEndTime(15)}
                  className="px-3 py-1 text-xs font-medium bg-surface-low border border-hairline hover:border-ink/40 text-ink rounded-lg transition-colors"
                >
                  +15 phút
                </button>
                <button
                  type="button"
                  onClick={() => handlePresetEndTime(60)}
                  className="px-3 py-1 text-xs font-medium bg-surface-low border border-hairline hover:border-ink/40 text-ink rounded-lg transition-colors"
                >
                  +1 giờ
                </button>
                <button
                  type="button"
                  onClick={() => handlePresetEndTime(24 * 60)}
                  className="px-3 py-1 text-xs font-medium bg-surface-low border border-hairline hover:border-ink/40 text-ink rounded-lg transition-colors"
                >
                  +1 ngày
                </button>
              </div>
            </div>
          </div>

          {/* Deposit & Soft-Close Options (v0.3) */}
          <div className="border-t border-hairline pt-5 space-y-4">
            {/* 4-Tier Deposit Toggle */}
            <div className="p-4 rounded-xl border border-hairline bg-surface-low space-y-3">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <label
                    htmlFor="toggle-require-deposit"
                    className="text-sm font-bold text-ink cursor-pointer"
                  >
                    Yêu cầu đặt cọc tham gia đấu giá (4 bậc)
                  </label>
                  <p className="text-xs text-muted mt-0.5">
                    Người đấu giá cần nộp cọc trước khi đặt giá; hoàn lại 100% nếu không thắng.
                  </p>
                </div>
                <input
                  id="toggle-require-deposit"
                  type="checkbox"
                  checked={requireDeposit}
                  onChange={(e) => {
                    setRequireDeposit(e.target.checked);
                    setIdempotencyKey(generateIdempotencyKey());
                  }}
                  className="h-5 w-5 rounded text-primary focus:ring-primary cursor-pointer"
                />
              </div>

              {requireDeposit && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-hairline text-xs">
                  <span className="text-muted">
                    Mức cọc dự kiến theo giá khởi điểm:{' '}
                    <strong className="text-ink">{depositPreview.percent}%</strong>
                  </span>
                  <span className="num text-sm font-extrabold text-primary">
                    {formatVnd(depositPreview.depositAmount)}
                  </span>
                </div>
              )}
            </div>

            {/* Soft-Close Toggle */}
            <div className="p-4 rounded-xl border border-hairline bg-surface-low space-y-3">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <label
                    htmlFor="toggle-soft-close"
                    className="text-sm font-bold text-ink cursor-pointer"
                  >
                    Chống bắn tỉa (Soft-Close)
                  </label>
                  <p className="text-xs text-muted mt-0.5">
                    Tự động gia hạn thời gian kết thúc nếu có lượt đặt giá vào những giây cuối.
                  </p>
                </div>
                <input
                  id="toggle-soft-close"
                  type="checkbox"
                  checked={enableSoftClose}
                  onChange={(e) => {
                    setEnableSoftClose(e.target.checked);
                    setIdempotencyKey(generateIdempotencyKey());
                  }}
                  className="h-5 w-5 rounded text-primary focus:ring-primary cursor-pointer"
                />
              </div>

              {enableSoftClose && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2.5 border-t border-hairline">
                  <div className="space-y-1">
                    <label
                      htmlFor="soft-close-window"
                      className="block text-[11px] font-semibold text-muted"
                    >
                      Cửa sổ kích hoạt (giây, 0–600)
                    </label>
                    <input
                      id="soft-close-window"
                      type="number"
                      min={0}
                      max={600}
                      value={softCloseWindowSeconds}
                      onChange={(e) => {
                        setSoftCloseWindowSeconds(e.target.value);
                        setIdempotencyKey(generateIdempotencyKey());
                      }}
                      className="num w-full h-9 px-3 bg-surface border border-hairline rounded-lg text-xs font-semibold text-ink focus:border-primary outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="soft-close-extend"
                      className="block text-[11px] font-semibold text-muted"
                    >
                      Gia hạn thêm (giây, 0–600)
                    </label>
                    <input
                      id="soft-close-extend"
                      type="number"
                      min={0}
                      max={600}
                      value={softCloseExtendSeconds}
                      onChange={(e) => {
                        setSoftCloseExtendSeconds(e.target.value);
                        setIdempotencyKey(generateIdempotencyKey());
                      }}
                      className="num w-full h-9 px-3 bg-surface border border-hairline rounded-lg text-xs font-semibold text-ink focus:border-primary outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="soft-close-max"
                      className="block text-[11px] font-semibold text-muted"
                    >
                      Số lần tối đa (0–50)
                    </label>
                    <input
                      id="soft-close-max"
                      type="number"
                      min={0}
                      max={50}
                      value={maxExtensions}
                      onChange={(e) => {
                        setMaxExtensions(e.target.value);
                        setIdempotencyKey(generateIdempotencyKey());
                      }}
                      className="num w-full h-9 px-3 bg-surface border border-hairline rounded-lg text-xs font-semibold text-ink focus:border-primary outline-none"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-hairline flex flex-col sm:flex-row items-center justify-end gap-3">
            <Link
              to="/seller/products"
              className="w-full sm:w-auto h-11 px-5 rounded-xl border border-hairline bg-surface hover:border-ink/40 text-ink text-sm font-medium inline-flex items-center justify-center transition-colors"
            >
              Hủy bỏ
            </Link>

            <button
              type="submit"
              disabled={isSubmitting || !selectedProduct}
              className="w-full sm:w-auto h-11 px-6 rounded-xl bg-primary hover:bg-primary-hover text-white text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {isSubmitting ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin stroke-[1.5]" />
                  <span>Đang khởi tạo phiên...</span>
                </>
              ) : (
                <>
                  <Gavel className="h-4 w-4 stroke-[1.5]" />
                  <span>Tạo phiên đấu giá</span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
