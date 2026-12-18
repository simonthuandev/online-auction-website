import React, { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, useBlocker, useNavigate, useParams } from 'react-router-dom';
import {
  Controller,
  useFieldArray,
  useForm,
  useWatch,
  type Resolver,
} from 'react-hook-form';
import { toast } from 'sonner';
import { useAppSelector } from '@/store';
import { ApiError } from '@/api/client';
import { uploadApi } from '@/api/upload.api';
import type { Product } from '@/contracts/api.generated';
import { useCategories, useProduct } from '../hooks/useProducts';
import { StatusBadge } from '../components/StatusBadge';
import { AppraisalDocumentViewer } from '../components/AppraisalDocumentViewer';
import { resolveAppraisalPreview } from '../utils/appraisalPreview';
import { ImageListField } from './components/ImageListField';
import { DeleteProductModal } from './components/DeleteProductModal';
import {
  AppSelect,
  ErrorState,
  MarkdownContent,
  Skeleton,
} from '@/components/common';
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
  Bold,
  CheckCircle2,
  Eye,
  FileCheck2,
  FileQuestion,
  Heading2,
  Italic,
  List,
  Loader2,
  Lock,
  PackagePlus,
  Plus,
  Quote,
  Save,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';

const EMPTY_PRODUCT_FORM: ProductFormValues = {
  categoryId: '',
  title: '',
  description: '',
  condition: 'NEW',
  images: [],
  specifications: [],
  hasAppraisal: false,
  appraisal: {
    documentUrl: '',
    title: '',
    issuer: '',
    issuedAt: '',
  },
};

function toProductFormValues(product: Product): ProductFormValues {
  const hasAppraisal = Boolean(product.appraisal?.documentUrl);
  return {
    categoryId: product.categoryId ?? '',
    title: product.title ?? '',
    description: product.description ?? '',
    condition: product.condition ?? 'NEW',
    images: (product.images ?? []).map((img) => ({
      url: img.url,
      isPrimary: Boolean(img.isPrimary),
    })),
    specifications: (product.specifications ?? []).map((spec) => ({
      label: spec.label,
      value: spec.value,
    })),
    hasAppraisal,
    appraisal: {
      documentUrl: product.appraisal?.documentUrl ?? '',
      title: product.appraisal?.title ?? '',
      issuer: product.appraisal?.issuer ?? '',
      issuedAt: product.appraisal?.issuedAt ?? '',
    },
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
  const specErrors: Array<{
    label?: { type: string; message: string };
    value?: { type: string; message: string };
  }> = [];
  const appraisalErrors: Record<string, { type: string; message: string }> = {};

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
    } else if (
      first === 'specifications' &&
      typeof second === 'number' &&
      (issue.path[2] === 'label' || issue.path[2] === 'value')
    ) {
      specErrors[second] = {
        ...specErrors[second],
        [issue.path[2]]: { type: 'validation', message: issue.message },
      };
    } else if (first === 'appraisal' && typeof second === 'string') {
      if (!appraisalErrors[second]) {
        appraisalErrors[second] = { type: 'validation', message: issue.message };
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
  if (specErrors.length > 0) {
    errors.specifications = specErrors;
  }
  if (Object.keys(appraisalErrors).length > 0) {
    errors.appraisal = appraisalErrors;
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
  const [descriptionTab, setDescriptionTab] = useState<'write' | 'preview'>(
    'write'
  );
  const [isUploadingAppraisalDoc, setIsUploadingAppraisalDoc] = useState(false);
  const descriptionRef = useRef<HTMLTextAreaElement | null>(null);
  const appraisalFileInputRef = useRef<HTMLInputElement | null>(null);

  const routeKey = `${isEditMode}:${id ?? ''}`;
  if (routeKey !== prevRouteKey) {
    setPrevRouteKey(routeKey);
    setIsNavigationBypassed(false);
  }

  const createMutation = useCreateProduct();
  const updateMutation = useUpdateProduct();
  const deleteMutation = useDeleteProduct();

  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    setValue,
    getValues,
    formState: { errors, isDirty, isSubmitting, defaultValues },
  } = useForm<ProductFormValues>({
    resolver: productZodResolver,
    defaultValues:
      isEditMode && product
        ? toProductFormValues(product)
        : EMPTY_PRODUCT_FORM,
    mode: 'onBlur',
  });

  const {
    fields: specFields,
    append: appendSpec,
    remove: removeSpec,
  } = useFieldArray({
    control,
    name: 'specifications',
  });

  const watchedValues = useWatch({ control });
  const watchedImages = useWatch({ control, name: 'images' }) ?? [];
  const watchedHasAppraisal = Boolean(
    useWatch({ control, name: 'hasAppraisal' })
  );
  const watchedAppraisal = useWatch({ control, name: 'appraisal' });
  const watchedDescription = useWatch({ control, name: 'description' }) ?? '';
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
        <div className="bg-surface border border-hairline rounded-2xl p-6 space-y-5">
          <Skeleton className="h-11 w-full rounded-xl" />
          <Skeleton className="h-11 w-full rounded-xl" />
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (
    isEditMode &&
    (isProductNotFound || (!product && !isLoadingProduct && !isProductError))
  ) {
    return (
      <div className="max-w-md mx-auto my-12 p-8 text-center bg-surface border border-hairline rounded-2xl space-y-5">
        <div className="w-12 h-12 mx-auto rounded-xl bg-amber-soft border border-amber-border text-amber-strong flex items-center justify-center">
          <FileQuestion className="h-6 w-6 stroke-[1.75]" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-xl font-bold text-ink">Không tìm thấy sản phẩm</h2>
          <p className="text-sm text-muted">
            Sản phẩm này không tồn tại hoặc đã bị xóa trước đó.
          </p>
        </div>
        <Link
          to="/seller/products"
          className="inline-flex items-center justify-center gap-2 h-10 px-5 bg-primary hover:bg-primary-hover text-white text-sm font-semibold rounded-xl transition-colors"
        >
          <ArrowLeft className="h-4 w-4 stroke-[1.75]" />
          <span>Quay lại danh sách sản phẩm</span>
        </Link>
      </div>
    );
  }

  if (isProductForbidden) {
    return (
      <div className="max-w-md mx-auto my-12 p-8 text-center bg-surface border border-hairline rounded-2xl space-y-5">
        <div className="w-12 h-12 mx-auto rounded-xl bg-danger-soft border border-danger-border text-danger-strong flex items-center justify-center">
          <ShieldAlert className="h-6 w-6 stroke-[1.75]" />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-xl font-bold text-ink">
            Bạn không có quyền chỉnh sửa sản phẩm này
          </h2>
          <p className="text-sm text-muted">
            {forbiddenError ||
              'Chỉ người bán đã tạo sản phẩm mới có thể chỉnh sửa hoặc xóa.'}
          </p>
        </div>
        <div className="flex items-center justify-center gap-3">
          <Link
            to="/seller/products"
            className="inline-flex items-center gap-2 h-10 px-4 bg-primary hover:bg-primary-hover text-white text-sm font-semibold rounded-xl transition-colors"
          >
            <ArrowLeft className="h-4 w-4 stroke-[1.75]" />
            <span>Về Kênh người bán</span>
          </Link>
          {id && (
            <Link
              to={`/products/${id}`}
              className="inline-flex items-center gap-2 h-10 px-4 border border-hairline bg-surface hover:border-ink/40 text-ink text-sm font-medium rounded-xl transition-colors"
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
            className="h-10 px-4 rounded-xl border border-hairline bg-surface hover:border-ink/40 text-sm font-semibold text-ink inline-flex items-center gap-1.5 transition-colors"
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

  const descriptionField = register('description');

  const insertMarkdownSnippet = (
    prefix: string,
    suffix: string,
    placeholder: string
  ) => {
    if (isReadOnly) return;
    setDescriptionTab('write');
    const el = descriptionRef.current;
    const current = getValues('description') ?? '';
    if (!el) {
      setValue('description', `${current}${prefix}${placeholder}${suffix}`, {
        shouldDirty: true,
        shouldValidate: true,
      });
      return;
    }
    const start = el.selectionStart ?? current.length;
    const end = el.selectionEnd ?? current.length;
    const selected = current.slice(start, end) || placeholder;
    const updated =
      current.slice(0, start) + prefix + selected + suffix + current.slice(end);
    setValue('description', updated, {
      shouldDirty: true,
      shouldValidate: true,
    });
    requestAnimationFrame(() => {
      el.focus();
      const cursorStart = start + prefix.length;
      el.setSelectionRange(cursorStart, cursorStart + selected.length);
    });
  };

  const handleUploadAppraisalImage = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setIsUploadingAppraisalDoc(true);
    try {
      const uploadedUrl = await uploadApi.uploadImageToCloudinary('product', file);
      setValue('appraisal.documentUrl', uploadedUrl, {
        shouldDirty: true,
        shouldValidate: true,
      });
      toast.success('Đã tải ảnh chứng từ thẩm định lên Cloudinary.');
    } catch (err) {
      toast.error(uploadApi.mapUploadErrorMessage(err));
    } finally {
      setIsUploadingAppraisalDoc(false);
    }
  };

  const appraisalPreviewMeta = watchedHasAppraisal
    ? resolveAppraisalPreview(watchedAppraisal?.documentUrl)
    : null;

  return (
    <div className="max-w-3xl mx-auto pb-12 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-hairline">
        <div className="flex items-center gap-3">
          <Link
            to="/seller/products"
            className="w-10 h-10 flex items-center justify-center rounded-xl border border-hairline bg-surface text-ink hover:border-ink/40 transition-colors"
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
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl border border-danger-border bg-surface hover:bg-danger-soft text-danger-strong text-xs sm:text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <Trash2 className="h-4 w-4 stroke-[1.75]" />
            <span>Xóa sản phẩm</span>
          </button>
        )}
      </div>

      {/* Read-only lock banner */}
      {isReadOnly && (
        <div
          className="flex items-start gap-3 p-4 rounded-2xl bg-amber-soft border border-amber-border text-ink"
          role="status"
        >
          <Lock className="h-5 w-5 text-amber-strong shrink-0 mt-0.5 stroke-[1.75]" />
          <div className="text-sm space-y-0.5">
            <p className="font-semibold text-amber-strong">
              Sản phẩm đang ở chế độ chỉ đọc
            </p>
            <p className="text-muted">{editability.reason}</p>
          </div>
        </div>
      )}

      {serverError && (
        <div
          className="flex items-start gap-2.5 p-4 rounded-2xl bg-danger-soft border border-danger-border text-sm text-danger-strong"
          role="alert"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 stroke-[1.75]" />
          <span>{serverError}</span>
        </div>
      )}

      {successMessage && (
        <div
          className="flex items-center justify-between gap-2.5 p-4 rounded-2xl bg-emerald-soft border border-emerald-border text-sm text-emerald-strong"
          role="status"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 stroke-[1.75]" />
            <span>{successMessage}</span>
          </div>
          {id && (
            <Link
              to={`/products/${id}`}
              className="text-xs sm:text-sm font-semibold underline shrink-0"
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
        className="bg-surface border border-hairline rounded-2xl p-5 sm:p-7 space-y-6"
      >
        {/* Category Selector */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="product-category"
              className="block text-sm font-semibold text-ink"
            >
              Danh mục sản phẩm <span className="text-danger-strong">*</span>
            </label>
            {isCategoriesError && (
              <button
                type="button"
                onClick={() => void refetchCategories()}
                className="text-xs font-semibold text-primary hover:underline"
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
            <p className="text-xs font-medium text-danger-strong" role="alert">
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
            Tiêu đề sản phẩm <span className="text-danger-strong">*</span>
          </label>
          <input
            id="product-title"
            type="text"
            disabled={isReadOnly}
            aria-invalid={Boolean(errors.title)}
            placeholder="Ví dụ: Đồng hồ cơ cổ điển Seiko Presage..."
            {...register('title')}
            className={`block w-full h-11 px-3.5 text-sm rounded-xl border bg-surface text-ink placeholder:text-muted outline-none transition-colors ${
              errors.title
                ? 'border-danger focus:border-danger'
                : 'border-hairline focus:border-primary'
            } disabled:bg-surface-low disabled:text-muted`}
          />
          {errors.title && (
            <p className="text-xs font-medium text-danger-strong" role="alert">
              {errors.title.message}
            </p>
          )}
        </div>

        {/* Condition */}
        <div className="space-y-2">
          <span className="block text-sm font-semibold text-ink">
            Tình trạng sản phẩm <span className="text-danger-strong">*</span>
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {PRODUCT_CONDITION_OPTIONS.map((opt) => (
              <label
                key={opt.value}
                className={`flex flex-col p-3.5 rounded-xl border cursor-pointer transition-colors ${
                  isReadOnly
                    ? 'opacity-65 cursor-not-allowed bg-surface-low'
                    : 'bg-surface hover:border-ink/40'
                } border-hairline`}
              >
                <div className="flex items-center gap-2">
                  <input
                    type="radio"
                    value={opt.value}
                    disabled={isReadOnly}
                    {...register('condition')}
                    className="h-4 w-4 accent-primary"
                  />
                  <span className="text-xs sm:text-sm font-semibold text-ink">
                    {opt.label}
                  </span>
                </div>
                <span className="text-xs text-muted mt-1 pl-6">
                  {opt.description}
                </span>
              </label>
            ))}
          </div>
          {errors.condition && (
            <p className="text-xs font-medium text-danger-strong" role="alert">
              {errors.condition.message}
            </p>
          )}
        </div>

        {/* Description (Markdown + Preview) */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="product-description"
              className="block text-sm font-semibold text-ink"
            >
              Mô tả chi tiết (hỗ trợ Markdown){' '}
              <span className="text-danger-strong">*</span>
            </label>

            <div className="inline-flex rounded-xl border border-hairline bg-surface-low p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setDescriptionTab('write')}
                className={`px-3 py-1 rounded-lg font-medium transition-colors ${
                  descriptionTab === 'write'
                    ? 'bg-surface text-ink font-semibold shadow-2xs'
                    : 'text-muted hover:text-ink'
                }`}
              >
                Soạn thảo
              </button>
              <button
                type="button"
                onClick={() => setDescriptionTab('preview')}
                className={`px-3 py-1 rounded-lg font-medium inline-flex items-center gap-1 transition-colors ${
                  descriptionTab === 'preview'
                    ? 'bg-surface text-ink font-semibold shadow-2xs'
                    : 'text-muted hover:text-ink'
                }`}
              >
                <Eye className="h-3.5 w-3.5 stroke-[1.5]" />
                <span>Xem trước</span>
              </button>
            </div>
          </div>

          {descriptionTab === 'write' && !isReadOnly && (
            <div className="flex flex-wrap items-center gap-1 p-1.5 rounded-t-xl border border-b-0 border-hairline bg-surface-low">
              <button
                type="button"
                onClick={() => insertMarkdownSnippet('**', '**', 'chữ đậm')}
                title="In đậm"
                className="p-1.5 rounded text-muted hover:text-ink hover:bg-surface transition-colors"
              >
                <Bold className="h-3.5 w-3.5 stroke-[1.75]" />
              </button>
              <button
                type="button"
                onClick={() => insertMarkdownSnippet('*', '*', 'chữ nghiêng')}
                title="In nghiêng"
                className="p-1.5 rounded text-muted hover:text-ink hover:bg-surface transition-colors"
              >
                <Italic className="h-3.5 w-3.5 stroke-[1.75]" />
              </button>
              <button
                type="button"
                onClick={() =>
                  insertMarkdownSnippet('\n## ', '\n', 'Đặc tính nổi bật')
                }
                title="Tiêu đề mục"
                className="p-1.5 rounded text-muted hover:text-ink hover:bg-surface transition-colors"
              >
                <Heading2 className="h-3.5 w-3.5 stroke-[1.75]" />
              </button>
              <button
                type="button"
                onClick={() => insertMarkdownSnippet('\n- ', '', 'Mục chi tiết')}
                title="Danh sách gạch đầu dòng"
                className="p-1.5 rounded text-muted hover:text-ink hover:bg-surface transition-colors"
              >
                <List className="h-3.5 w-3.5 stroke-[1.75]" />
              </button>
              <button
                type="button"
                onClick={() =>
                  insertMarkdownSnippet('\n> ', '\n', 'Ghi chú nổi bật')
                }
                title="Trích dẫn"
                className="p-1.5 rounded text-muted hover:text-ink hover:bg-surface transition-colors"
              >
                <Quote className="h-3.5 w-3.5 stroke-[1.75]" />
              </button>
              <span className="ml-auto text-[11px] text-muted px-2 hidden sm:inline">
                Hỗ trợ **đậm**, *nghiêng*, danh sách `-`, bảng Markdown
              </span>
            </div>
          )}

          {descriptionTab === 'write' ? (
            <textarea
              id="product-description"
              rows={6}
              disabled={isReadOnly}
              aria-invalid={Boolean(errors.description)}
              placeholder="Mô tả rõ nguồn gốc, lịch sử sử dụng, tình trạng thực tế... (hỗ trợ Markdown)"
              name={descriptionField.name}
              onChange={descriptionField.onChange}
              onBlur={descriptionField.onBlur}
              ref={(el) => {
                descriptionField.ref(el);
                descriptionRef.current = el;
              }}
              className={`block w-full p-3.5 text-sm ${
                !isReadOnly ? 'rounded-b-xl rounded-t-none' : 'rounded-xl'
              } border bg-surface text-ink placeholder:text-muted outline-none transition-colors resize-y leading-relaxed ${
                errors.description
                  ? 'border-danger focus:border-danger'
                  : 'border-hairline focus:border-primary'
              } disabled:bg-surface-low disabled:text-muted`}
            />
          ) : (
            <div className="min-h-[156px] p-4 rounded-xl border border-hairline bg-surface-low">
              <MarkdownContent content={watchedDescription} />
            </div>
          )}

          {errors.description && (
            <p className="text-xs font-medium text-danger-strong" role="alert">
              {errors.description.message}
            </p>
          )}
        </div>

        {/* Specifications Field Array (Optional) */}
        <div className="pt-4 border-t border-hairline space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="block text-sm font-semibold text-ink">
                Thông số chi tiết (tùy chọn)
              </span>
              <p className="text-xs text-muted mt-0.5">
                Hiển thị thành bảng 2 cột gọn đẹp (VD: Đường kính vỏ — 41 mm,
                Xuất xứ — Thụy Sĩ).
              </p>
            </div>
            {!isReadOnly && (
              <button
                type="button"
                onClick={() => appendSpec({ label: '', value: '' })}
                disabled={specFields.length >= 30}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl border border-hairline bg-surface-low hover:border-ink/40 text-xs font-semibold text-ink disabled:opacity-45 transition-colors"
              >
                <Plus className="h-3.5 w-3.5 stroke-[1.75]" />
                <span>Thêm thông số ({specFields.length}/30)</span>
              </button>
            )}
          </div>

          {specFields.length > 0 && (
            <div className="space-y-2">
              {specFields.map((specField, index) => {
                const rowError = Array.isArray(errors.specifications)
                  ? errors.specifications[index]
                  : undefined;
                return (
                  <div
                    key={specField.id}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-start"
                  >
                    <div className="sm:col-span-5 space-y-1">
                      <input
                        type="text"
                        disabled={isReadOnly}
                        placeholder="Tên thông số (VD: Chất liệu)"
                        {...register(`specifications.${index}.label`)}
                        className={`block w-full h-10 px-3 text-xs sm:text-sm rounded-xl border bg-surface text-ink placeholder:text-muted outline-none transition-colors ${
                          rowError?.label
                            ? 'border-danger'
                            : 'border-hairline focus:border-primary'
                        } disabled:bg-surface-low disabled:text-muted`}
                      />
                      {rowError?.label?.message && (
                        <p className="text-xs text-danger-strong">
                          {rowError.label.message}
                        </p>
                      )}
                    </div>

                    <div className="sm:col-span-6 space-y-1">
                      <input
                        type="text"
                        disabled={isReadOnly}
                        placeholder="Giá trị (VD: Thép 904L)"
                        {...register(`specifications.${index}.value`)}
                        className={`block w-full h-10 px-3 text-xs sm:text-sm rounded-xl border bg-surface text-ink placeholder:text-muted outline-none transition-colors ${
                          rowError?.value
                            ? 'border-danger'
                            : 'border-hairline focus:border-primary'
                        } disabled:bg-surface-low disabled:text-muted`}
                      />
                      {rowError?.value?.message && (
                        <p className="text-xs text-danger-strong">
                          {rowError.value.message}
                        </p>
                      )}
                    </div>

                    <div className="sm:col-span-1 flex justify-end">
                      {!isReadOnly && (
                        <button
                          type="button"
                          onClick={() => removeSpec(index)}
                          aria-label={`Xóa thông số #${index + 1}`}
                          className="h-10 w-10 flex items-center justify-center rounded-xl border border-hairline bg-surface text-muted hover:text-danger-strong hover:border-danger-border transition-colors"
                        >
                          <Trash2 className="h-4 w-4 stroke-[1.75]" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Optional Appraisal Document (PDF / Google Drive / Image) */}
        <div className="pt-4 border-t border-hairline space-y-3">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <FileCheck2 className="h-4 w-4 text-emerald-strong stroke-[1.75]" />
                <span className="text-sm font-semibold text-ink">
                  Biên bản / Chứng từ thẩm định (tùy chọn)
                </span>
              </div>
              <p className="text-xs text-muted">
                Mặc định tắt. Bật nếu sản phẩm có file PDF / Google Drive / ảnh
                giấy kiểm định để người mua xem trước trực tiếp.
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={watchedHasAppraisal}
              disabled={isReadOnly}
              onClick={() => {
                setValue('hasAppraisal', !watchedHasAppraisal, {
                  shouldDirty: true,
                  shouldValidate: true,
                });
              }}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus:outline-hidden disabled:opacity-50 ${
                watchedHasAppraisal ? 'bg-emerald-strong' : 'bg-hairline'
              }`}
            >
              <span
                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform ${
                  watchedHasAppraisal ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {watchedHasAppraisal && (
            <div className="p-4 rounded-xl bg-surface-low border border-hairline space-y-4">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="appraisal-document-url"
                    className="block text-xs sm:text-sm font-semibold text-ink"
                  >
                    Đường dẫn tài liệu (Google Drive / PDF / Ảnh){' '}
                    <span className="text-danger-strong">*</span>
                  </label>

                  {!isReadOnly && (
                    <>
                      <input
                        ref={appraisalFileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => void handleUploadAppraisalImage(e)}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => appraisalFileInputRef.current?.click()}
                        disabled={isUploadingAppraisalDoc}
                        className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-hairline bg-surface hover:border-ink/40 text-xs font-semibold text-ink disabled:opacity-50 transition-colors"
                      >
                        {isUploadingAppraisalDoc ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin stroke-[1.75]" />
                        ) : (
                          <Upload className="h-3.5 w-3.5 stroke-[1.75]" />
                        )}
                        <span>Tải ảnh chứng từ</span>
                      </button>
                    </>
                  )}
                </div>

                <input
                  id="appraisal-document-url"
                  type="url"
                  disabled={isReadOnly}
                  placeholder="https://drive.google.com/file/d/.../view hoặc link file .pdf / ảnh chứng từ"
                  {...register('appraisal.documentUrl')}
                  className={`block w-full h-10 px-3 text-xs sm:text-sm rounded-xl border bg-surface text-ink placeholder:text-muted outline-none transition-colors ${
                    errors.appraisal?.documentUrl
                      ? 'border-danger'
                      : 'border-hairline focus:border-primary'
                  } disabled:bg-surface-low disabled:text-muted`}
                />
                {errors.appraisal?.documentUrl?.message && (
                  <p className="text-xs font-medium text-danger-strong" role="alert">
                    {errors.appraisal.documentUrl.message}
                  </p>
                )}
                <p className="text-xs text-muted">
                  Mẹo: Nếu dùng Google Drive, hãy bật quyền chia sẻ{' '}
                  <strong>&ldquo;Bất kỳ ai có đường liên kết đều có thể xem&rdquo;</strong>{' '}
                  để hệ thống hiển thị xem trước trực tiếp trên web.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="appraisal-title"
                    className="block text-xs font-medium text-muted"
                  >
                    Tiêu đề / Số biên bản
                  </label>
                  <input
                    id="appraisal-title"
                    type="text"
                    disabled={isReadOnly}
                    placeholder="VD: Biên bản số VN-2026-88"
                    {...register('appraisal.title')}
                    className="block w-full h-10 px-3 text-xs sm:text-sm rounded-xl border border-hairline bg-surface text-ink placeholder:text-muted outline-none focus:border-primary disabled:bg-surface-low disabled:text-muted"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="appraisal-issuer"
                    className="block text-xs font-medium text-muted"
                  >
                    Đơn vị / Chuyên gia cấp
                  </label>
                  <input
                    id="appraisal-issuer"
                    type="text"
                    disabled={isReadOnly}
                    placeholder="VD: Viện Ngọc học"
                    {...register('appraisal.issuer')}
                    className="block w-full h-10 px-3 text-xs sm:text-sm rounded-xl border border-hairline bg-surface text-ink placeholder:text-muted outline-none focus:border-primary disabled:bg-surface-low disabled:text-muted"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="appraisal-issued-at"
                    className="block text-xs font-medium text-muted"
                  >
                    Ngày cấp
                  </label>
                  <input
                    id="appraisal-issued-at"
                    type="text"
                    disabled={isReadOnly}
                    placeholder="VD: 15/12/2026"
                    {...register('appraisal.issuedAt')}
                    className="block w-full h-10 px-3 text-xs sm:text-sm rounded-xl border border-hairline bg-surface text-ink placeholder:text-muted outline-none focus:border-primary disabled:bg-surface-low disabled:text-muted"
                  />
                </div>
              </div>

              {appraisalPreviewMeta && (
                <div className="space-y-1.5 pt-1">
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-muted">
                    Xem trước tài liệu thẩm định
                  </span>
                  <AppraisalDocumentViewer
                    mode="compact"
                    appraisal={{
                      documentUrl: appraisalPreviewMeta.originalUrl,
                      title: watchedAppraisal?.title?.trim() || null,
                      issuer: watchedAppraisal?.issuer?.trim() || null,
                      issuedAt: watchedAppraisal?.issuedAt?.trim() || null,
                    }}
                  />
                </div>
              )}
            </div>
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
                className={`p-4 rounded-xl border text-left transition-colors ${
                  effectiveTargetStatus === 'DRAFT'
                    ? 'border-primary bg-primary-container/40'
                    : 'border-hairline bg-surface hover:border-ink/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-ink">
                    Lưu dưới dạng bản nháp
                  </span>
                  <StatusBadge status="DRAFT" size="sm" />
                </div>
                <p className="text-xs text-muted mt-1.5">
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
                className={`p-4 rounded-xl border text-left transition-colors ${
                  effectiveTargetStatus === 'READY'
                    ? 'border-primary bg-primary-container/40'
                    : 'border-hairline bg-surface hover:border-ink/40'
                } disabled:opacity-60 disabled:cursor-not-allowed disabled:bg-surface-low`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-ink">
                    Công khai lên sàn
                  </span>
                  <StatusBadge status="READY" size="sm" />
                </div>
                <p className="text-xs text-muted mt-1.5">
                  Hiển thị công khai và có thể tạo phiên đấu giá từ sản phẩm
                  này.
                </p>
              </button>
            </div>

            {!readyCheck.allowed && readyCheck.reason && (
              <p className="text-xs sm:text-sm text-amber-strong font-medium bg-amber-soft border border-amber-border rounded-xl px-3.5 py-2.5">
                {readyCheck.reason}
              </p>
            )}
          </div>
        )}

        {/* Submit Footer */}
        <div className="pt-4 border-t border-hairline flex flex-wrap items-center justify-end gap-3">
          <Link
            to="/seller/products"
            className="h-10 sm:h-11 px-4 rounded-xl border border-hairline bg-surface hover:border-ink/40 text-sm font-medium text-ink inline-flex items-center transition-colors"
          >
            Hủy bỏ
          </Link>

          {!isReadOnly && (
            <button
              type="submit"
              disabled={isMutating || (isEditMode && !hasEditChanges)}
              className="inline-flex items-center gap-2 h-10 sm:h-11 px-5 rounded-xl bg-primary hover:bg-primary-hover text-white text-sm font-semibold transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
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
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/45 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm bg-surface rounded-2xl border border-hairline shadow-xl p-6 space-y-4">
            <h3 className="text-base font-bold text-ink">
              Bạn có thay đổi chưa lưu
            </h3>
            <p className="text-sm text-muted leading-relaxed">
              Nếu rời khỏi trang lúc này, các thông tin bạn vừa chỉnh sửa sẽ bị
              mất.
            </p>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => blocker.reset()}
                className="h-10 px-4 rounded-xl border border-hairline bg-surface hover:border-ink/40 text-sm font-medium text-ink transition-colors"
              >
                Ở lại trang
              </button>
              <button
                type="button"
                onClick={() => blocker.proceed()}
                className="h-10 px-4 rounded-xl bg-danger-strong hover:bg-danger text-white text-sm font-semibold transition-colors"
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
