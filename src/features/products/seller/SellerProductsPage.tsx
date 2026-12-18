import React, { useCallback, useEffect, useState } from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  useSearchParams,
} from 'react-router-dom';
import { toast } from 'sonner';
import type { Product } from '@/contracts/api.generated';
import { useCategories, useSellerProducts } from '../hooks/useProducts';
import {
  SELLER_PRODUCT_STATUSES,
  buildSellerProductFilterParams,
  parseSellerProductFilters,
  type SellerProductStatus,
} from '../utils/filterHelpers';
import { StatusBadge } from '../components/StatusBadge';
import { ConditionBadge } from '../components/ConditionBadge';
import {
  AppImage,
  AppSelect,
  EmptyState,
  ErrorState,
  Skeleton,
  getStatusMeta,
} from '@/components/common';
import { DeleteProductModal } from './components/DeleteProductModal';
import { SellerProductPreviewModal } from './components/SellerProductPreviewModal';
import { useDeleteProduct } from './hooks/useSellerProductMutations';
import { isProductEditable } from './utils/productFormHelpers';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit,
  Eye,
  Folder,
  Gavel,
  Lock,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';

export const SellerProductsPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const deleteMutation = useDeleteProduct();

  const filters = parseSellerProductFilters(searchParams);

  const [localSearch, setLocalSearch] = useState(filters.search ?? '');
  const [prevSearchQuery, setPrevSearchQuery] = useState(filters.search ?? '');

  if ((filters.search ?? '') !== prevSearchQuery) {
    setPrevSearchQuery(filters.search ?? '');
    setLocalSearch(filters.search ?? '');
  }

  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [previewProduct, setPreviewProduct] = useState<Product | null>(null);

  const flashToast = (
    location.state as { toastMessage?: string } | null
  )?.toastMessage;
  const [dismissedToast, setDismissedToast] = useState(false);

  const { data: categoryData, isLoading: isLoadingCategories } = useCategories({
    page: 1,
    pageSize: 100,
  });

  const {
    data: productPage,
    isLoading,
    isError,
    error,
    refetch,
    isPlaceholderData,
  } = useSellerProducts(filters);

  const updateFilters = useCallback(
    (updates: {
      categoryId?: string;
      status?: SellerProductStatus;
      search?: string;
      page?: number;
    }) => {
      const nextParams = buildSellerProductFilterParams({
        ...filters,
        ...updates,
        page: updates.page ?? 1,
      });
      setSearchParams(nextParams);
    },
    [filters, setSearchParams]
  );

  useEffect(() => {
    const handler = setTimeout(() => {
      const trimmed = localSearch.trim();
      const currentTrimmed = (filters.search ?? '').trim();
      if (trimmed !== currentTrimmed) {
        updateFilters({ search: trimmed || undefined, page: 1 });
      }
    }, 350);

    return () => clearTimeout(handler);
  }, [localSearch, filters.search, updateFilters]);

  const handleResetFilters = useCallback(() => {
    setLocalSearch('');
    setSearchParams(new URLSearchParams());
  }, [setSearchParams]);

  const handlePageChange = useCallback(
    (newPage: number) => {
      const nextParams = buildSellerProductFilterParams({
        ...filters,
        page: newPage,
      });
      setSearchParams(nextParams);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [filters, setSearchParams]
  );

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleteError(null);
    try {
      const deletedTitle = deleteTarget.title ?? '';
      await deleteMutation.mutateAsync(deleteTarget.id);
      setDeleteTarget(null);
      toast.success(`Đã xóa sản phẩm "${deletedTitle}"`);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Không thể xóa sản phẩm. Vui lòng thử lại.';
      setDeleteError(msg);
      toast.error(msg);
    }
  };

  const categories = categoryData?.items ?? [];
  const products = productPage?.items ?? [];
  const total = productPage?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / filters.pageSize));
  const currentPage = Math.min(filters.page, totalPages);
  const hasActiveFilters = Boolean(
    filters.categoryId || filters.status || filters.search
  );

  return (
    <div className="space-y-6 pb-12">
      {/* Editorial Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-hairline">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-muted mb-1">
            Kênh người bán
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-ink">
            Sản phẩm của tôi
          </h1>
          <p className="text-sm text-muted mt-1">
            Quản lý toàn bộ sản phẩm của bạn từ bản nháp đến khi đưa lên sàn đấu
            giá.
          </p>
        </div>

        <Link
          to="/seller/products/new"
          className="h-10 sm:h-11 px-5 rounded-xl bg-primary hover:bg-primary-hover text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
        >
          <Plus className="h-4 w-4 stroke-[1.75]" />
          <span>Tạo sản phẩm mới</span>
        </Link>
      </div>

      {/* Seller Dashboard Tabs */}
      <nav
        aria-label="Điều hướng kênh người bán"
        className="flex items-center gap-2 border-b border-hairline pb-3 overflow-x-auto"
      >
        <Link
          to="/seller/products"
          className="h-10 px-4 rounded-xl bg-primary text-white text-sm font-semibold inline-flex items-center whitespace-nowrap"
        >
          Sản phẩm của tôi
        </Link>
        <Link
          to="/seller/auctions"
          className="h-10 px-4 rounded-xl border border-hairline bg-surface hover:border-ink/40 text-ink text-sm font-medium inline-flex items-center transition-colors whitespace-nowrap"
        >
          Phiên đấu giá của tôi
        </Link>
      </nav>

      {/* Flash Banner */}
      {flashToast && !dismissedToast && (
        <div
          className="flex items-center justify-between gap-3 p-4 rounded-2xl bg-emerald-soft border border-emerald-border text-sm text-emerald-strong"
          role="status"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 stroke-[1.75]" />
            <span>{flashToast}</span>
          </div>
          <button
            type="button"
            onClick={() => setDismissedToast(true)}
            className="text-xs font-semibold hover:underline"
          >
            Đóng
          </button>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="bg-surface border border-hairline rounded-2xl p-5 space-y-4">
        {/* Status Pills */}
        <div
          className="flex items-center gap-2 overflow-x-auto pb-1"
          role="tablist"
          aria-label="Lọc trạng thái sản phẩm của tôi"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!filters.status}
            onClick={() => updateFilters({ status: undefined, page: 1 })}
            className={`h-9 px-4 rounded-xl text-sm whitespace-nowrap transition-colors ${
              !filters.status
                ? 'bg-primary text-white font-semibold'
                : 'bg-surface-low border border-hairline text-ink hover:border-ink/40 font-medium'
            }`}
          >
            Tất cả
          </button>
          {SELLER_PRODUCT_STATUSES.map((status) => {
            const isSelected = filters.status === status;
            return (
              <button
                key={status}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => updateFilters({ status, page: 1 })}
                className={`h-9 px-4 rounded-xl text-sm whitespace-nowrap transition-colors ${
                  isSelected
                    ? 'bg-primary text-white font-semibold'
                    : 'bg-surface-low border border-hairline text-ink hover:border-ink/40 font-medium'
                }`}
              >
                {getStatusMeta('product', status).label}
              </button>
            );
          })}
        </div>

        {/* Search + Category + Reset */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
          <div className="relative sm:col-span-6">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted pointer-events-none stroke-[1.5]" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Tìm theo tiêu đề hoặc mô tả sản phẩm..."
              aria-label="Tìm kiếm sản phẩm của tôi"
              className="block w-full h-10 pl-9 pr-9 text-sm rounded-lg border border-hairline bg-canvas text-ink placeholder:text-muted focus:bg-surface focus:border-ink outline-none transition-colors"
            />
            {localSearch && (
              <button
                type="button"
                onClick={() => {
                  setLocalSearch('');
                  updateFilters({ search: undefined, page: 1 });
                }}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink transition-colors"
              >
                <X className="h-4 w-4 stroke-[1.5]" />
              </button>
            )}
          </div>

          <div className="sm:col-span-4">
            <AppSelect
              value={filters.categoryId ?? ''}
              onChange={(val) =>
                updateFilters({
                  categoryId: val || undefined,
                  page: 1,
                })
              }
              options={[
                { value: '', label: 'Tất cả danh mục' },
                ...categories.map((cat) => ({
                  value: cat.id,
                  label: cat.name,
                })),
              ]}
              searchable
              placeholder="Tất cả danh mục"
              searchPlaceholder="Tìm danh mục..."
              emptyMessage="Không tìm thấy danh mục phù hợp."
              disabled={isLoadingCategories}
              prefixIcon={<Folder className="h-4 w-4 stroke-[1.5]" />}
              ariaLabel="Lọc theo danh mục"
              triggerClassName="h-10 bg-surface"
            />
          </div>

          <div className="sm:col-span-2 flex items-center justify-between sm:justify-end gap-2">
            {!isLoading && !isError && (
              <span className="text-xs text-muted whitespace-nowrap">
                <span className="num font-semibold text-ink">{total}</span> sản
                phẩm
              </span>
            )}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-sm font-semibold text-primary hover:underline whitespace-nowrap"
              >
                Xóa bộ lọc
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Loading Skeleton */}
      {isLoading ? (
        <div
          className="bg-surface border border-hairline rounded-2xl divide-y divide-hairline"
          role="status"
          aria-label="Đang tải danh sách sản phẩm"
        >
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="p-4 flex items-center gap-4">
              <Skeleton className="h-20 w-24 rounded-xl shrink-0" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3 w-1/3" />
              </div>
            </div>
          ))}
        </div>
      ) : isError ? (
        <ErrorState
          title="Không thể tải danh sách sản phẩm"
          error={error}
          onRetry={() => void refetch()}
        />
      ) : products.length === 0 ? (
        <EmptyState
          title={
            hasActiveFilters
              ? 'Không tìm thấy sản phẩm phù hợp'
              : 'Bạn chưa có sản phẩm nào'
          }
          description={
            hasActiveFilters
              ? 'Không có sản phẩm nào khớp với điều kiện lọc hiện tại.'
              : 'Hãy tạo sản phẩm đầu tiên để thêm ảnh, chuyển sang Sẵn sàng và khởi tạo phiên đấu giá.'
          }
          actionText={
            hasActiveFilters ? 'Xóa bộ lọc' : 'Tạo sản phẩm mới'
          }
          onAction={() => {
            if (hasActiveFilters) {
              handleResetFilters();
            } else {
              navigate('/seller/products/new');
            }
          }}
        />
      ) : (
        <div className="space-y-6">
          <div
            className={`bg-surface border border-hairline rounded-2xl divide-y divide-hairline overflow-hidden transition-opacity duration-150 ${
              isPlaceholderData ? 'opacity-60' : 'opacity-100'
            }`}
          >
            {products.map((product) => {
              const editability = isProductEditable(product.status);
              const canEditOrDelete = editability.editable;
              const primaryImage =
                product.images?.find((img) => img.isPrimary)?.url ||
                product.images?.[0]?.url;

              return (
                <div
                  key={product.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-surface-low/60 transition-colors"
                >
                  <div className="flex items-start sm:items-center gap-4 min-w-0">
                    <button
                      type="button"
                      onClick={() => setPreviewProduct(product)}
                      aria-label={`Xem nhanh ${product.title ?? 'sản phẩm'}`}
                      className="h-20 w-24 rounded-xl bg-surface-low border border-hairline overflow-hidden shrink-0 hover:border-ink/40 transition-colors cursor-pointer"
                    >
                      <AppImage
                        src={primaryImage}
                        alt={product.title ?? 'Sản phẩm'}
                        variant="product"
                        className="h-full w-full object-cover"
                      />
                    </button>

                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={product.status} size="sm" />
                        <ConditionBadge
                          condition={product.condition}
                          size="sm"
                        />
                        {product.category?.name && (
                          <span className="text-xs font-medium text-muted bg-surface-low border border-hairline px-2.5 py-0.5 rounded-full">
                            {product.category.name}
                          </span>
                        )}
                      </div>

                      <h2 className="text-base font-semibold text-ink truncate">
                        <button
                          type="button"
                          onClick={() => setPreviewProduct(product)}
                          className="text-left hover:text-primary transition-colors truncate max-w-full cursor-pointer"
                        >
                          {product.title ?? 'Chưa có tiêu đề'}
                        </button>
                      </h2>

                      {!canEditOrDelete && editability.reason && (
                        <p className="text-xs text-amber-strong flex items-center gap-1">
                          <Lock className="h-3.5 w-3.5 shrink-0 stroke-[1.75]" />
                          <span>{editability.reason}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPreviewProduct(product)}
                      className="h-10 px-3.5 rounded-xl border border-hairline bg-surface hover:border-ink/40 text-xs sm:text-sm font-medium text-ink inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Eye className="h-4 w-4 stroke-[1.75]" />
                      <span>Xem</span>
                    </button>

                    {canEditOrDelete ? (
                      <Link
                        to={`/seller/products/${product.id}/edit`}
                        className="h-10 px-3.5 rounded-xl border border-hairline bg-surface hover:border-ink/40 text-xs sm:text-sm font-semibold text-ink inline-flex items-center gap-1.5 transition-colors"
                      >
                        <Edit className="h-4 w-4 stroke-[1.75]" />
                        <span>Sửa</span>
                      </Link>
                    ) : (
                      <button
                        type="button"
                        disabled
                        title={editability.reason}
                        className="h-10 px-3.5 rounded-xl border border-hairline bg-surface-low text-xs sm:text-sm font-medium text-muted inline-flex items-center gap-1.5 cursor-not-allowed"
                      >
                        <Edit className="h-4 w-4 stroke-[1.75]" />
                        <span>Sửa</span>
                      </button>
                    )}

                    {product.status === 'READY' && (
                      <Link
                        to={`/seller/auctions/new?productId=${product.id}`}
                        className="h-10 px-3.5 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors"
                      >
                        <Gavel className="h-4 w-4 stroke-[1.75]" />
                        <span>Tạo đấu giá</span>
                      </Link>
                    )}

                    <button
                      type="button"
                      disabled={!canEditOrDelete}
                      title={
                        !canEditOrDelete ? editability.reason : 'Xóa sản phẩm'
                      }
                      onClick={() => {
                        setDeleteError(null);
                        setDeleteTarget(product);
                      }}
                      className="h-10 px-3.5 rounded-xl border border-hairline bg-surface text-xs sm:text-sm font-semibold text-danger-strong hover:border-danger-border hover:bg-danger-soft disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Trash2 className="h-4 w-4 stroke-[1.75]" />
                      <span>Xóa</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-hairline">
              <p className="text-xs text-muted">
                Trang{' '}
                <span className="num font-semibold text-ink">
                  {currentPage}
                </span>{' '}
                /{' '}
                <span className="num font-semibold text-ink">{totalPages}</span>{' '}
                (<span className="num">{total}</span> sản phẩm)
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage <= 1 || isPlaceholderData}
                  className="inline-flex items-center gap-1 h-9 px-3.5 rounded-xl border border-hairline bg-surface text-sm font-medium text-ink hover:border-ink/40 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft className="h-4 w-4 stroke-[1.5]" />
                  Trước
                </button>
                <button
                  type="button"
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage >= totalPages || isPlaceholderData}
                  className="inline-flex items-center gap-1 h-9 px-3.5 rounded-xl border border-hairline bg-surface text-sm font-medium text-ink hover:border-ink/40 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Sau
                  <ChevronRight className="h-4 w-4 stroke-[1.5]" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <DeleteProductModal
        isOpen={Boolean(deleteTarget)}
        productTitle={deleteTarget?.title ?? ''}
        isDeleting={deleteMutation.isPending}
        errorMessage={deleteError}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />

      <SellerProductPreviewModal
        product={previewProduct}
        onClose={() => setPreviewProduct(null)}
      />
    </div>
  );
};
