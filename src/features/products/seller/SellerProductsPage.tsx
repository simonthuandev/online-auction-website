import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useQueries } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAppSelector } from '@/store';
import { productApi } from '@/api/product.api';
import type { Product } from '@/contracts/api.generated';
import { PRODUCT_QUERY_KEYS } from '../hooks/useProducts';
import { StatusBadge } from '../components/StatusBadge';
import { ConditionBadge } from '../components/ConditionBadge';
import { AppImage, EmptyState, Skeleton } from '@/components/common';
import { DeleteProductModal } from './components/DeleteProductModal';
import { useRecentDraftIds } from './hooks/useRecentDraftIds';
import { useDeleteProduct } from './hooks/useSellerProductMutations';
import {
  getErrorStatusCode,
  isProductEditable,
} from './utils/productFormHelpers';
import {
  AlertCircle,
  CheckCircle2,
  Edit,
  Eye,
  Gavel,
  Lock,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';

export const SellerProductsPage: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user } = useAppSelector((state) => state.auth);
  const { draftIds, addDraftId, removeDraftId } = useRecentDraftIds(user?.id);
  const deleteMutation = useDeleteProduct(user?.id);

  const [lookupId, setLookupId] = useState('');
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const flashToast = (
    location.state as { toastMessage?: string } | null
  )?.toastMessage;
  const [dismissedToast, setDismissedToast] = useState(false);

  const productQueries = useQueries({
    queries: draftIds.map((id) => ({
      queryKey: PRODUCT_QUERY_KEYS.detail(id),
      queryFn: () => productApi.getProduct(id),
      staleTime: 1000 * 30,
      retry: (failureCount: number, error: unknown) => {
        if (getErrorStatusCode(error) === 404) return false;
        return failureCount < 1;
      },
    })),
  });

  useEffect(() => {
    productQueries.forEach((query, index) => {
      const targetId = draftIds[index];
      if (!targetId) return;

      if (query.isError && getErrorStatusCode(query.error) === 404) {
        removeDraftId(targetId);
      } else if (
        query.isSuccess &&
        query.data &&
        user?.id &&
        query.data.sellerId !== user.id
      ) {
        removeDraftId(targetId);
      }
    });
  }, [productQueries, draftIds, user?.id, removeDraftId]);

  const handleLookupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError(null);
    const trimmed = lookupId.trim();
    if (!trimmed) return;
    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        trimmed
      )
    ) {
      setLookupError('Mã sản phẩm phải là UUID hợp lệ.');
      return;
    }
    addDraftId(trimmed);
    setLookupId('');
    toast.success('Đã thêm mã sản phẩm vào danh sách theo dõi');
  };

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

  const isLoadingAny = productQueries.some((q) => q.isLoading);
  const loadedProducts = productQueries
    .map((q) => q.data)
    .filter(
      (p): p is Product =>
        Boolean(p) && (!user?.id || p?.sellerId === user.id)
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
            Quản lý các sản phẩm bản nháp và sản phẩm đã tạo gần đây để chuẩn bị
            mở phiên đấu giá.
          </p>
        </div>

        <Link
          to="/seller/products/new"
          className="h-10 px-4 rounded-lg bg-vermilion hover:bg-vermilion/90 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
        >
          <Plus className="h-4 w-4 stroke-[1.5]" />
          <span>Tạo sản phẩm mới</span>
        </Link>
      </div>

      {/* Flash Banner */}
      {flashToast && !dismissedToast && (
        <div
          className="flex items-center justify-between gap-3 p-4 rounded-lg bg-emerald/10 border border-emerald/25 text-xs sm:text-sm text-emerald"
          role="status"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 stroke-[1.5]" />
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

      {/* Quick Add Product by UUID */}
      <form
        onSubmit={handleLookupSubmit}
        className="bg-surface border border-hairline rounded-lg p-4 space-y-2"
      >
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted pointer-events-none stroke-[1.5]" />
            <input
              type="text"
              value={lookupId}
              onChange={(e) => setLookupId(e.target.value)}
              placeholder="Nhập UUID sản phẩm để mở lại bản nháp từ thiết bị khác..."
              aria-label="Nhập UUID sản phẩm"
              className="num block w-full h-10 pl-9 pr-3 text-xs sm:text-sm rounded-lg border border-hairline bg-canvas text-ink placeholder:text-muted placeholder:font-sans focus:bg-surface focus:border-ink outline-none transition-colors"
            />
          </div>
          <button
            type="submit"
            className="h-10 px-4 rounded-lg border border-hairline bg-surface hover:border-ink text-xs font-semibold text-ink transition-colors shrink-0"
          >
            Thêm vào danh sách
          </button>
        </div>
        {lookupError && (
          <p
            className="text-xs text-vermilion flex items-center gap-1"
            role="alert"
          >
            <AlertCircle className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>{lookupError}</span>
          </p>
        )}
      </form>

      {/* Loading Skeleton */}
      {isLoadingAny && loadedProducts.length === 0 && (
        <div className="bg-surface border border-hairline rounded-lg divide-y divide-hairline">
          {[1, 2, 3].map((n) => (
            <div key={n} className="p-4 flex items-center gap-4">
              <Skeleton className="h-20 w-20 rounded-lg shrink-0" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3 w-1/3" />
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Empty State */}
      {!isLoadingAny && loadedProducts.length === 0 && (
        <EmptyState
          title="Chưa có sản phẩm nào gần đây"
          description="Danh sách này lưu các sản phẩm (bao gồm bản nháp) bạn đã tạo trên trình duyệt này. Hãy tạo sản phẩm đầu tiên để bắt đầu đấu giá."
          actionText="Tạo sản phẩm mới"
          onAction={() => {
            navigate('/seller/products/new');
          }}
        />
      )}

      {/* Product List */}
      {loadedProducts.length > 0 && (
        <div className="bg-surface border border-hairline rounded-lg divide-y divide-hairline overflow-hidden">
          {loadedProducts.map((product) => {
            const editability = isProductEditable(product.status);
            const canEditOrDelete = editability.editable;
            const primaryImage =
              product.images?.find((img) => img.isPrimary)?.url ||
              product.images?.[0]?.url;

            return (
              <div
                key={product.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-canvas/50 transition-colors"
              >
                <div className="flex items-start sm:items-center gap-4 min-w-0">
                  <div className="h-20 w-24 rounded-lg bg-stone border border-hairline overflow-hidden shrink-0">
                    <AppImage
                      src={primaryImage}
                      alt={product.title ?? 'Sản phẩm'}
                      variant="product"
                      className="h-full w-full object-cover"
                    />
                  </div>

                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={product.status} size="sm" />
                      <ConditionBadge condition={product.condition} size="sm" />
                      {product.category?.name && (
                        <span className="text-[11px] font-medium text-muted bg-stone border border-hairline px-2 py-0.5 rounded">
                          {product.category.name}
                        </span>
                      )}
                    </div>

                    <h2 className="text-sm sm:text-base font-semibold text-ink truncate">
                      <Link
                        to={`/products/${product.id}`}
                        className="hover:text-vermilion transition-colors"
                      >
                        {product.title ?? 'Chưa có tiêu đề'}
                      </Link>
                    </h2>

                    {!canEditOrDelete && editability.reason && (
                      <p className="text-[11px] text-amber flex items-center gap-1">
                        <Lock className="h-3 w-3 shrink-0 stroke-[1.5]" />
                        <span>{editability.reason}</span>
                      </p>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Link
                    to={`/products/${product.id}`}
                    className="h-9 px-3 rounded-lg border border-hairline bg-surface hover:border-ink text-xs font-medium text-ink inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Eye className="h-3.5 w-3.5 stroke-[1.5]" />
                    <span>Xem</span>
                  </Link>

                  {canEditOrDelete ? (
                    <Link
                      to={`/seller/products/${product.id}/edit`}
                      className="h-9 px-3 rounded-lg border border-hairline bg-surface hover:border-ink text-xs font-semibold text-ink inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Edit className="h-3.5 w-3.5 stroke-[1.5]" />
                      <span>Sửa</span>
                    </Link>
                  ) : (
                    <button
                      type="button"
                      disabled
                      title={editability.reason}
                      className="h-9 px-3 rounded-lg border border-hairline bg-stone text-xs font-medium text-muted inline-flex items-center gap-1.5 cursor-not-allowed"
                    >
                      <Edit className="h-3.5 w-3.5 stroke-[1.5]" />
                      <span>Sửa</span>
                    </button>
                  )}

                  {product.status === 'READY' && (
                    <Link
                      to={`/seller/auctions/new?productId=${product.id}`}
                      className="h-9 px-3 rounded-lg bg-vermilion hover:bg-vermilion/90 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Gavel className="h-3.5 w-3.5 stroke-[1.5]" />
                      <span>Tạo đấu giá</span>
                    </Link>
                  )}

                  <button
                    type="button"
                    disabled={!canEditOrDelete}
                    title={!canEditOrDelete ? editability.reason : 'Xóa sản phẩm'}
                    onClick={() => {
                      setDeleteError(null);
                      setDeleteTarget(product);
                    }}
                    className="h-9 px-3 rounded-lg border border-hairline bg-surface text-xs font-semibold text-vermilion hover:border-vermilion disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5 stroke-[1.5]" />
                    <span>Xóa</span>
                  </button>
                </div>
              </div>
            );
          })}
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
    </div>
  );
};
