import React, { useEffect, useMemo, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, useBlocker, useNavigate, useParams } from 'react-router-dom';
import { Controller, useForm, useWatch, type Resolver } from 'react-hook-form';
import { toast } from 'sonner';
import { useAppSelector } from '@/store';
import { ApiError } from '@/api/client';
import type { Product } from '@/contracts/api.generated';
import { useCategories, useProduct } from '../hooks/useProducts';
import { StatusBadge } from '../components/StatusBadge';
import { ImageListField } from './components/ImageListField';
import { DeleteProductModal } from './components/DeleteProductModal';
import { AppSelect, ErrorState, Skeleton } from '@/components/common';
import {
  useCreateProduct,
  useDeleteProduct,
  useUpdateProduct,
} from './hooks/useSellerProductMutations';
import {
  PRODUCT_CONDITION_OPTIONS,
  buildCreateProductPayload,
  buildProductPatchPayload,
  buildUpdateProductPayload,
  canTransitionToReady,
  getErrorStatusCode,
  hasProductFormChanges,
  isProductEditable,
  productFormSchema,
  type ProductFormValues,
} from './utils/productFormHelpers';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  FileQuestion,
  Lock,
  PackagePlus,
  Save,
  ShieldAlert,
  Trash2,
} from 'lucide-react';

const EMPTY_PRODUCT_FORM: ProductFormValues = {
  categoryId: '',
  title: '',
  description: '',
  condition: 'NEW',
  images: [],
};

function toProductFormValues(product: Product): ProductFormValues {
  return {
    categoryId: product.categoryId ?? '',
    title: product.title ?? '',
    description: product.description ?? '',
    condition: product.condition ?? 'NEW',
    images: (product.images ?? []).map((img) => ({
      url: img.url,
      isPrimary: Boolean(img.isPrimary),
    })),
  };
}

const productZodResolver: Resolver<ProductFormValues> = async (values) => {
  const result = productFormSchema.safeParse(values);
  if (result.success) {
    return { values: result.data, errors: {} };
  }

  const fieldErrors: Record<string, { type: string; message: string }> = {};
  const imageErrors: Array<{ url?: { type: string; message: string } }> = [];
  let imagesRootError: { type: string; message: string } | undefined;

  for (const issue of result.error.issues) {
    const [first, second] = issue.path;
    if (first === 'images') {
      if (typeof second === 'number') {
        imageErrors[second] = {
          url: { type: 'validation', message: issue.message },
        };
      } else {
        imagesRootError = { type: 'validation', message: issue.message };
      }
    } else if (typeof first === 'string' && !fieldErrors[first]) {
      fieldErrors[first] = { type: 'validation', message: issue.message };
    }
  }

  const errors: Record<string, unknown> = { ...fieldErrors };
  if (imageErrors.length > 0 || imagesRootError) {
    errors.images = Object.assign(
      imageErrors,
      imagesRootError ? { root: imagesRootError } : {}
    );
  }

  return {
    values: {},
    errors: errors as never,
  };
};

export const ProductFormPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();
  const { user } = useAppSelector((state) => state.auth);

  const [targetStatus, setTargetStatus] = useState<'DRAFT' | 'READY'>(() =>
    isEditMode && product?.status === 'READY' ? 'READY' : 'DRAFT'
  );
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [forbiddenError, setForbiddenError] = useState<string | null>(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isNavigationBypassed, setIsNavigationBypassed] = useState(false);
  const [prevRouteKey, setPrevRouteKey] = useState(`${isEditMode}:${id ?? ''}`);

  const routeKey = `${isEditMode}:${id ?? ''}`;
  if (routeKey !== prevRouteKey) {
    setPrevRouteKey(routeKey);
    setIsNavigationBypassed(false);
  }

  const {
    data: categoriesPage,
    isLoading: isLoadingCategories,
    isError: isCategoriesError,
    refetch: refetchCategories,
  } = useCategories({ page: 1, pageSize: 100 });

  const {
    data: product,
    isLoading: isLoadingProduct,
    isError: isProductError,
    error: productError,
    refetch: refetchProduct,
  } = useProduct(isEditMode ? id : undefined);

  const createMutation = useCreateProduct();
  const updateMutation = useUpdateProduct();
  const deleteMutation = useDeleteProduct();

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isDirty, isSubmitting, defaultValues },
  } = useForm<ProductFormValues>({
    resolver: productZodResolver,
    defaultValues:
      isEditMode && product
        ? toProductFormValues(product)
        : EMPTY_PRODUCT_FORM,
    mode: 'onBlur',
  });

  const watchedValues = useWatch({ control });
  const watchedImages = useWatch({ control, name: 'images' }) ?? [];
  const [prevProduct, setPrevProduct] = useState<Product | undefined>(() =>
    isEditMode ? product : undefined
  );

  if (isEditMode && product && product !== prevProduct) {
    setPrevProduct(product);
    setTargetStatus(product.status === 'READY' ? 'READY' : 'DRAFT');
  }

  useEffect(() => {
    if (isEditMode && product) {
      reset(toProductFormValues(product));
    }
  }, [isEditMode, product, reset]);

  const categories = useMemo(
    () => categoriesPage?.items ?? [],
    [categoriesPage]
  );
  const categoryOptions = useMemo(() => {
    const opts = categories.map((c) => ({
      value: c.id,
      label: c.name,
    }));
    if (
      isEditMode &&
      product?.categoryId &&
      product.category?.name &&
      !opts.some((o) => o.value === product.categoryId)
    ) {
      opts.unshift({
        value: product.categoryId,
        label: product.category.name,
      });
    }
    return opts;
  }, [categories, isEditMode, product]);

  const productErrorStatus = getErrorStatusCode(productError);
  const isProductNotFound = isEditMode && productErrorStatus === 404;
  const isProductForbidden =
    isEditMode &&
    (productErrorStatus === 403 ||
      Boolean(forbiddenError) ||
      Boolean(product && user?.id && product.sellerId !== user.id));

  const editability = isEditMode
    ? isProductEditable(product?.status)
    : { editable: true };
  const isReadOnly = isEditMode && !editability.editable;
  const isMutating =
    isSubmitting || createMutation.isPending || updateMutation.isPending;

  const readyCheck = canTransitionToReady(watchedImages);

  const effectiveTargetStatus: 'DRAFT' | 'READY' =
    targetStatus === 'READY' && readyCheck.allowed ? 'READY' : 'DRAFT';

  const isEditHydrated =
    !isEditMode ||
    (Boolean(product) &&
      defaultValues?.categoryId === (product?.categoryId ?? '') &&
      defaultValues?.title === (product?.title ?? '') &&
      (defaultValues?.images?.length ?? 0) === (product?.images?.length ?? 0));

  const hasEditChanges =
    isEditMode && isEditHydrated
      ? hasProductFormChanges(product, watchedValues, effectiveTargetStatus)
      : false;

  const shouldBlockNavigation =
    (isEditMode ? hasEditChanges : isDirty) &&
    !isNavigationBypassed &&
    !createMutation.isSuccess &&
    !deleteMutation.isSuccess;

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (shouldBlockNavigation) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [shouldBlockNavigation]);

  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      shouldBlockNavigation &&
      currentLocation.pathname !== nextLocation.pathname
  );

  const applyServerFieldErrors = (err: ApiError) => {
    const resp = err.response as { details?: unknown } | undefined;
    const details = resp?.details;
    if (!details || typeof details !== 'object') return;

    if (Array.isArray(details)) {
      for (const item of details) {
        if (
          item &&
          typeof item === 'object' &&
          'field' in item &&
          'message' in item
        ) {
          const field = String((item as { field: unknown }).field);
          const message = String((item as { message: unknown }).message);
          if (
            field === 'categoryId' ||
            field === 'title' ||
            field === 'description' ||
            field === 'condition'
          ) {
            setError(field, { type: 'server', message });
          }
        }
      }
    } else {
      for (const [key, val] of Object.entries(
        details as Record<string, unknown>
      )) {
        if (
          (key === 'categoryId' ||
            key === 'title' ||
            key === 'description' ||
            key === 'condition') &&
          typeof val === 'string'
        ) {
          setError(key, { type: 'server', message: val });
        }
      }
    }
  };

  const onSubmit = async (values: ProductFormValues) => {
    setServerError(null);
    setSuccessMessage(null);

    try {
      if (!isEditMode) {
        const payload = buildCreateProductPayload(values);
        const created = await createMutation.mutateAsync(payload);

        if (effectiveTargetStatus === 'READY') {
          try {
            await updateMutation.mutateAsync({
              id: created.id,
              input: { status: 'READY' },
            });
            const okMsg = 'Tạo và công khai sản phẩm lên sàn thành công!';
            toast.success(okMsg);
            flushSync(() => {
              setIsNavigationBypassed(true);
            });
            navigate(`/products/${created.id}`, {
              state: { toastMessage: okMsg },
            });
            return;
          } catch (publishErr: unknown) {
            const detail =
              publishErr instanceof Error && publishErr.message
                ? ` (${publishErr.message})`
                : '';
            const warnMsg = `Sản phẩm đã được lưu dưới dạng Bản nháp nhưng chưa thể công khai lên sàn${detail}. Bạn có thể bấm công khai lại tại đây.`;
            toast.warning(warnMsg);
            flushSync(() => {
              setIsNavigationBypassed(true);
            });
            navigate(`/seller/products/${created.id}/edit`, {
              state: { toastMessage: warnMsg },
            });
            return;
          }
        }

        const draftMsg = 'Tạo sản phẩm nháp thành công!';
        toast.success(draftMsg);
        flushSync(() => {
          setIsNavigationBypassed(true);
        });
        navigate(`/products/${created.id}`, {
          state: { toastMessage: draftMsg },
        });
        return;
      }

      if (!id || isReadOnly) return;

      const payload = product
        ? buildProductPatchPayload(product, values, effectiveTargetStatus)
        : buildUpdateProductPayload(values, effectiveTargetStatus);

      if (Object.keys(payload).length === 0) {
        toast.info('Chưa có thay đổi nào để lưu.');
        return;
      }

      const updated = await updateMutation.mutateAsync({ id, input: payload });
      reset(toProductFormValues(updated));
      setPrevProduct(updated);
      setTargetStatus(updated.status === 'READY' ? 'READY' : 'DRAFT');
      const okMsg = 'Đã lưu thay đổi sản phẩm thành công.';
      setSuccessMessage(okMsg);
      toast.success(okMsg);
    } catch (err: unknown) {
      setIsNavigationBypassed(false);
      const status = getErrorStatusCode(err);
      if (status === 403) {
        const msg = 'Bạn không có quyền chỉnh sửa sản phẩm này.';
        setForbiddenError(msg);
        toast.error(msg);
        return;
      }
      if (status === 409) {
        const msg =
          'Trạng thái sản phẩm vừa thay đổi (ví dụ đã được giữ chỗ hoặc đưa vào đấu giá). Hệ thống đang tải lại dữ liệu mới nhất.';
        setServerError(msg);
        toast.error(msg);
        await refetchProduct();
        return;
      }
      if (err instanceof ApiError) {
        if (status === 400) {
          applyServerFieldErrors(err);
        }
        const msg =
          err.message || 'Dữ liệu không hợp lệ. Vui lòng kiểm tra lại.';
        setServerError(msg);
        toast.error(msg);
        return;
      }
      if (err instanceof Error) {
        setServerError(err.message);
        toast.error(err.message);
        return;
      }
      const fallback = 'Không thể kết nối đến máy chủ. Vui lòng thử lại sau.';
      setServerError(fallback);
      toast.error(fallback);
    }
  };

  const handleConfirmDelete = async () => {
    if (!id || isReadOnly) return;
    setDeleteError(null);

    try {
      await deleteMutation.mutateAsync(id);
      setDeleteModalOpen(false);
      const msg = `Đã xóa sản phẩm "${product?.title ?? ''}" thành công.`;
      toast.success(msg);
      flushSync(() => {
        setIsNavigationBypassed(true);
      });
      navigate('/seller/products', {
        state: { toastMessage: msg },
      });
    } catch (err: unknown) {
      const status = getErrorStatusCode(err);
      if (status === 403) {
        setDeleteModalOpen(false);
        const msg = 'Bạn không có quyền xóa sản phẩm này.';
        setForbiddenError(msg);
        toast.error(msg);
        return;
      }
      if (status === 409) {
        setDeleteModalOpen(false);
        const msg =
          'Sản phẩm vừa chuyển trạng thái nên không thể xóa. Dữ liệu mới nhất đã được nạp lại.';
        setServerError(msg);
        toast.error(msg);
        await refetchProduct();
        return;
      }
      const msg =
        err instanceof Error
          ? err.message
          : 'Không thể xóa sản phẩm lúc này. Vui lòng thử lại.';
      setDeleteError(msg);
      toast.error(msg);
    }
  };

  if (isEditMode && isLoadingProduct) {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <Skeleton className="h-7 w-48" />
        <div className="bg-surface border border-hairline rounded-lg p-6 space-y-5">
          <Skeleton className="h-11 w-full rounded-lg" />
          <Skeleton className="h-11 w-full rounded-lg" />
          <Skeleton className="h-28 w-full rounded-lg" />
          <Skeleton className="h-24 w-full rounded-lg" />
        </div>
      </div>
    );
  }

  if (
    isEditMode &&
    (isProductNotFound || (!product && !isLoadingProduct && !isProductError))
  ) {
    return (
      <div className="max-w-md mx-auto my-12 p-8 text-center bg-surface border border-hairline rounded-lg space-y-5">
        <div className="w-12 h-12 mx-auto rounded-lg bg-amber/10 border border-amber/25 text-amber flex items-center justify-center">
          <FileQuestion className="h-6 w-6 stroke-[1.5]" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-xl font-bold text-ink">Không tìm thấy sản phẩm</h2>
          <p className="text-xs sm:text-sm text-muted">
            Sản phẩm này không tồn tại hoặc đã bị xóa trước đó.
          </p>
        </div>
        <Link
          to="/seller/products"
          className="inline-flex items-center justify-center gap-2 h-10 px-5 bg-vermilion hover:bg-vermilion/90 text-white text-sm font-semibold rounded-lg transition-colors"
        >
          <ArrowLeft className="h-4 w-4 stroke-[1.5]" />
          <span>Quay lại danh sách sản phẩm</span>
        </Link>
      </div>
    );
  }

  if (isProductForbidden) {
    return (
      <div className="max-w-md mx-auto my-12 p-8 text-center bg-surface border border-hairline rounded-lg space-y-5">
        <div className="w-12 h-12 mx-auto rounded-lg bg-vermilion/10 border border-vermilion/25 text-vermilion flex items-center justify-center">
          <ShieldAlert className="h-6 w-6 stroke-[1.5]" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-xl font-bold text-ink">
            Bạn không có quyền chỉnh sửa sản phẩm này
          </h2>
          <p className="text-xs sm:text-sm text-muted">
            {forbiddenError ||
              'Chỉ người bán đã tạo sản phẩm mới có thể chỉnh sửa hoặc xóa.'}
          </p>
        </div>
        <div className="flex items-center justify-center gap-3">
          <Link
            to="/seller/products"
            className="inline-flex items-center gap-2 h-10 px-4 bg-vermilion hover:bg-vermilion/90 text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors"
          >
            <ArrowLeft className="h-4 w-4 stroke-[1.5]" />
            <span>Về Kênh người bán</span>
          </Link>
          {id && (
            <Link
              to={`/products/${id}`}
              className="inline-flex items-center gap-2 h-10 px-4 border border-hairline bg-surface hover:border-ink text-ink text-xs sm:text-sm font-medium rounded-lg transition-colors"
            >
              Xem trang chi tiết
            </Link>
          )}
        </div>
      </div>
    );
  }

  if (isEditMode && isProductError) {
    return (
      <div className="max-w-lg mx-auto my-12 space-y-4">
        <ErrorState
          title="Không thể tải thông tin sản phẩm"
          error={productError}
          onRetry={() => void refetchProduct()}
        />
        <div className="flex justify-center">
          <Link
            to="/seller/products"
            className="h-9 px-4 rounded-lg border border-hairline bg-surface hover:border-ink text-xs font-semibold text-ink inline-flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>Quay lại</span>
          </Link>
        </div>
      </div>
    );
  }

  const imageItemErrors = Array.isArray(errors.images)
    ? errors.images.map((item) => item?.url?.message)
    : [];
  const imageRootError =
    errors.images && !Array.isArray(errors.images)
      ? (errors.images as { message?: string }).message
      : (errors.images as { root?: { message?: string } } | undefined)?.root
          ?.message;

  return (
    <div className="max-w-3xl mx-auto pb-12 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-hairline">
        <div className="flex items-center gap-3">
          <Link
            to="/seller/products"
            className="w-10 h-10 flex items-center justify-center rounded-lg border border-hairline bg-surface text-ink hover:border-ink transition-colors"
            aria-label="Quay lại danh sách sản phẩm của người bán"
          >
            <ArrowLeft className="h-4 w-4 stroke-[1.5]" />
          </Link>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl sm:text-2xl font-bold tracking-[-0.02em] text-ink">
                {isEditMode ? 'Chỉnh sửa sản phẩm' : 'Tạo sản phẩm mới'}
              </h1>
              {isEditMode && product && (
                <StatusBadge status={product.status} size="sm" />
              )}
            </div>
            <p className="text-xs sm:text-sm text-muted mt-0.5">
              {isEditMode
                ? 'Cập nhật thông tin, bộ ảnh hoặc chuyển trạng thái sẵn sàng đấu giá.'
                : 'Chọn lưu bản nháp để tiếp tục chỉnh sửa sau hoặc công khai lên sàn ngay khi đã có ảnh hợp lệ.'}
            </p>
          </div>
        </div>

        {isEditMode && product && (
          <button
            type="button"
            onClick={() => {
              setDeleteError(null);
              setDeleteModalOpen(true);
            }}
            disabled={isReadOnly || deleteMutation.isPending}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-hairline bg-surface hover:border-vermilion text-vermilion text-xs font-semibold disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <Trash2 className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>Xóa sản phẩm</span>
          </button>
        )}
      </div>

      {/* Read-only lock banner */}
      {isReadOnly && (
        <div
          className="flex items-start gap-3 p-4 rounded-lg bg-amber/10 border border-amber/25 text-ink"
          role="status"
        >
          <Lock className="h-5 w-5 text-amber shrink-0 mt-0.5 stroke-[1.5]" />
          <div className="text-xs sm:text-sm space-y-0.5">
            <p className="font-semibold text-amber">
              Sản phẩm đang ở chế độ chỉ đọc
            </p>
            <p className="text-muted">{editability.reason}</p>
          </div>
        </div>
      )}

      {serverError && (
        <div
          className="flex items-start gap-2.5 p-4 rounded-lg bg-vermilion/5 border border-vermilion/30 text-xs sm:text-sm text-vermilion"
          role="alert"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 stroke-[1.5]" />
          <span>{serverError}</span>
        </div>
      )}

      {successMessage && (
        <div
          className="flex items-center justify-between gap-2.5 p-4 rounded-lg bg-emerald/10 border border-emerald/25 text-xs sm:text-sm text-emerald"
          role="status"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 stroke-[1.5]" />
            <span>{successMessage}</span>
          </div>
          {id && (
            <Link
              to={`/products/${id}`}
              className="text-xs font-semibold underline shrink-0"
            >
              Xem trang chi tiết
            </Link>
          )}
        </div>
      )}

      {/* Main Form */}
      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="bg-surface border border-hairline rounded-lg p-5 sm:p-7 space-y-6"
      >
        {/* Category Selector */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="product-category"
              className="block text-sm font-semibold text-ink"
            >
              Danh mục sản phẩm <span className="text-vermilion">*</span>
            </label>
            {isCategoriesError && (
              <button
                type="button"
                onClick={() => void refetchCategories()}
                className="text-xs font-semibold text-vermilion hover:underline"
              >
                Tải lại danh mục
              </button>
            )}
          </div>

          <Controller
            control={control}
            name="categoryId"
            render={({ field }) => (
              <AppSelect
                id="product-category"
                value={field.value}
                onChange={(val) => field.onChange(val)}
                onBlur={field.onBlur}
                options={categoryOptions}
                searchable
                placeholder={
                  isLoadingCategories
                    ? 'Đang tải danh mục...'
                    : '-- Chọn hoặc gõ tìm danh mục --'
                }
                searchPlaceholder="Gõ tên danh mục để tìm nhanh..."
                emptyMessage={
                  isLoadingCategories
                    ? 'Đang tải danh mục...'
                    : 'Không tìm thấy danh mục phù hợp.'
                }
                disabled={isReadOnly || isLoadingCategories}
                error={Boolean(errors.categoryId)}
                ariaLabel="Danh mục sản phẩm"
                triggerClassName="h-11 bg-surface"
              />
            )}
          />

          {errors.categoryId && (
            <p className="text-xs font-medium text-vermilion" role="alert">
              {errors.categoryId.message}
            </p>
          )}
          <p className="text-xs text-muted">
            Danh mục sản phẩm do Quản trị viên quản lý để đảm bảo đồng nhất toàn sàn.
          </p>
        </div>

        {/* Title */}
        <div className="space-y-1.5">
          <label
            htmlFor="product-title"
            className="block text-sm font-semibold text-ink"
          >
            Tiêu đề sản phẩm <span className="text-vermilion">*</span>
          </label>
          <input
            id="product-title"
            type="text"
            disabled={isReadOnly}
            aria-invalid={Boolean(errors.title)}
            placeholder="Ví dụ: Đồng hồ cơ cổ điển Seiko Presage..."
            {...register('title')}
            className={`block w-full h-11 px-3.5 text-sm rounded-lg border bg-surface text-ink placeholder:text-muted outline-none transition-colors ${
              errors.title
                ? 'border-vermilion focus:border-vermilion'
                : 'border-hairline focus:border-ink'
            } disabled:bg-stone disabled:text-muted`}
          />
          {errors.title && (
            <p className="text-xs font-medium text-vermilion" role="alert">
              {errors.title.message}
            </p>
          )}
        </div>

        {/* Condition */}
        <div className="space-y-2">
          <span className="block text-sm font-semibold text-ink">
            Tình trạng sản phẩm <span className="text-vermilion">*</span>
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {PRODUCT_CONDITION_OPTIONS.map((opt) => (
              <label
                key={opt.value}
                className={`flex flex-col p-3 rounded-lg border cursor-pointer transition-colors ${
                  isReadOnly
                    ? 'opacity-65 cursor-not-allowed bg-stone'
                    : 'bg-surface hover:border-ink'
                } border-hairline`}
              >
                <div className="flex items-center gap-2">
                  <input
                    type="radio"
                    value={opt.value}
                    disabled={isReadOnly}
                    {...register('condition')}
                    className="h-4 w-4 accent-[#D9381E]"
                  />
                  <span className="text-xs font-semibold text-ink">
                    {opt.label}
                  </span>
                </div>
                <span className="text-[11px] text-muted mt-1 pl-6">
                  {opt.description}
                </span>
              </label>
            ))}
          </div>
          {errors.condition && (
            <p className="text-xs font-medium text-vermilion" role="alert">
              {errors.condition.message}
            </p>
          )}
        </div>

        {/* Description */}
        <div className="space-y-1.5">
          <label
            htmlFor="product-description"
            className="block text-sm font-semibold text-ink"
          >
            Mô tả chi tiết <span className="text-vermilion">*</span>
          </label>
          <textarea
            id="product-description"
            rows={5}
            disabled={isReadOnly}
            aria-invalid={Boolean(errors.description)}
            placeholder="Mô tả rõ nguồn gốc, thông số kỹ thuật, tình trạng thực tế và phụ kiện đi kèm..."
            {...register('description')}
            className={`block w-full p-3.5 text-sm rounded-lg border bg-surface text-ink placeholder:text-muted outline-none transition-colors resize-y leading-relaxed ${
              errors.description
                ? 'border-vermilion focus:border-vermilion'
                : 'border-hairline focus:border-ink'
            } disabled:bg-stone disabled:text-muted`}
          />
          {errors.description && (
            <p className="text-xs font-medium text-vermilion" role="alert">
              {errors.description.message}
            </p>
          )}
        </div>

        {/* Images Field */}
        <div className="pt-4 border-t border-hairline">
          <Controller
            control={control}
            name="images"
            render={({ field }) => (
              <ImageListField
                images={field.value}
                onChange={field.onChange}
                disabled={isReadOnly}
                itemErrors={imageItemErrors}
                rootError={imageRootError}
              />
            )}
          />
        </div>

        {/* Status Selection (Create & Edit mode when editable) */}
        {!isReadOnly && (
          <div className="pt-4 border-t border-hairline space-y-3">
            <span className="block text-sm font-semibold text-ink">
              Trạng thái hiển thị
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTargetStatus('DRAFT')}
                className={`p-3.5 rounded-lg border text-left transition-colors ${
                  effectiveTargetStatus === 'DRAFT'
                    ? 'border-ink bg-stone/60'
                    : 'border-hairline bg-surface hover:border-ink'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-ink">
                    Lưu dưới dạng bản nháp
                  </span>
                  <StatusBadge status="DRAFT" size="sm" />
                </div>
                <p className="text-[11px] text-muted mt-1.5">
                  Ẩn khỏi danh sách công khai. Bạn có thể tiếp tục chỉnh sửa
                  sau.
                </p>
              </button>

              <button
                type="button"
                disabled={!readyCheck.allowed}
                onClick={() => {
                  if (readyCheck.allowed) {
                    setTargetStatus('READY');
                  }
                }}
                className={`p-3.5 rounded-lg border text-left transition-colors ${
                  effectiveTargetStatus === 'READY'
                    ? 'border-ink bg-stone/60'
                    : 'border-hairline bg-surface hover:border-ink'
                } disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-stone/40`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-ink">
                    Công khai lên sàn
                  </span>
                  <StatusBadge status="READY" size="sm" />
                </div>
                <p className="text-[11px] text-muted mt-1.5">
                  Hiển thị công khai và có thể tạo phiên đấu giá từ sản phẩm
                  này.
                </p>
              </button>
            </div>

            {!readyCheck.allowed && readyCheck.reason && (
              <p className="text-xs text-amber font-medium bg-amber/10 border border-amber/25 rounded-lg px-3 py-2">
                {readyCheck.reason}
              </p>
            )}
          </div>
        )}

        {/* Submit Footer */}
        <div className="pt-4 border-t border-hairline flex flex-wrap items-center justify-end gap-3">
          <Link
            to="/seller/products"
            className="h-10 px-4 rounded-lg border border-hairline bg-surface hover:border-ink text-xs sm:text-sm font-medium text-ink inline-flex items-center transition-colors"
          >
            Hủy bỏ
          </Link>

          {!isReadOnly && (
            <button
              type="submit"
              disabled={isMutating || (isEditMode && !hasEditChanges)}
              className="inline-flex items-center gap-2 h-10 px-5 rounded-lg bg-vermilion hover:bg-vermilion/90 text-white text-xs sm:text-sm font-semibold transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isEditMode ? (
                <>
                  <Save className="h-4 w-4 stroke-[1.5]" />
                  <span>{isMutating ? 'Đang lưu...' : 'Lưu thay đổi'}</span>
                </>
              ) : effectiveTargetStatus === 'READY' ? (
                <>
                  <PackagePlus className="h-4 w-4 stroke-[1.5]" />
                  <span>
                    {isMutating ? 'Đang tạo & công khai...' : 'Tạo sản phẩm'}
                  </span>
                </>
              ) : (
                <>
                  <Save className="h-4 w-4 stroke-[1.5]" />
                  <span>
                    {isMutating
                      ? 'Đang lưu bản nháp...'
                      : 'Lưu dưới dạng nháp'}
                  </span>
                </>
              )}
            </button>
          )}
        </div>
      </form>

      {/* Unsaved Changes Blocker Dialog */}
      {blocker.state === 'blocked' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/40"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm bg-surface rounded-lg border border-ink p-5 space-y-4">
            <h3 className="text-base font-bold text-ink">
              Bạn có thay đổi chưa lưu
            </h3>
            <p className="text-xs sm:text-sm text-muted leading-relaxed">
              Nếu rời khỏi trang lúc này, các thông tin bạn vừa chỉnh sửa sẽ bị
              mất.
            </p>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => blocker.reset()}
                className="h-9 px-4 rounded-lg border border-hairline bg-surface hover:border-ink text-xs font-medium text-ink transition-colors"
              >
                Ở lại trang
              </button>
              <button
                type="button"
                onClick={() => blocker.proceed()}
                className="h-9 px-4 rounded-lg bg-vermilion hover:bg-vermilion/90 text-white text-xs font-semibold transition-colors"
              >
                Rời khỏi trang
              </button>
            </div>
          </div>
        </div>
      )}

      <DeleteProductModal
        isOpen={deleteModalOpen}
        productTitle={product?.title ?? ''}
        isDeleting={deleteMutation.isPending}
        errorMessage={deleteError}
        onCancel={() => setDeleteModalOpen(false)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
};
