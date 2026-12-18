import { z } from 'zod';
import type {
  CreateProductInput,
  ProductImageInput,
  UpdateProductInput,
} from '../../../../api/product.api.ts';
import type {
  Product,
  ProductAppraisal,
  ProductCondition,
  ProductSpecification,
  ProductStatus,
} from '../../../../contracts/api.generated.ts';

export const PRODUCT_CONDITION_OPTIONS: ReadonlyArray<{
  value: ProductCondition;
  label: string;
  description: string;
}> = [
  { value: 'NEW', label: 'Mới 100%', description: 'Sản phẩm nguyên hộp, chưa qua sử dụng' },
  { value: 'LIKE_NEW', label: 'Như mới (99%)', description: 'Đã mở hộp hoặc dùng lướt, không trầy xước' },
  { value: 'USED', label: 'Đã sử dụng', description: 'Sản phẩm đã qua sử dụng, còn hoạt động tốt' },
];

export function validateHttpImageUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export const productImageItemSchema = z.object({
  url: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập URL ảnh')
    .max(2048, 'URL ảnh tối đa 2048 ký tự')
    .refine(validateHttpImageUrl, 'URL ảnh phải bắt đầu bằng http:// hoặc https:// hợp lệ'),
  isPrimary: z.boolean(),
});

export const productSpecificationItemSchema = z.object({
  label: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập tên thông số')
    .max(100, 'Tên thông số tối đa 100 ký tự'),
  value: z
    .string()
    .trim()
    .min(1, 'Vui lòng nhập giá trị thông số')
    .max(300, 'Giá trị thông số tối đa 300 ký tự'),
});

export const productAppraisalDraftSchema = z.object({
  documentUrl: z.string().trim().max(2048, 'Đường dẫn tối đa 2048 ký tự'),
  title: z.string().trim().max(150, 'Tiêu đề biên bản tối đa 150 ký tự'),
  issuer: z.string().trim().max(150, 'Đơn vị thẩm định tối đa 150 ký tự'),
  issuedAt: z.string().trim().max(50, 'Ngày cấp tối đa 50 ký tự'),
});

export const productFormSchema = z
  .object({
    categoryId: z
      .string()
      .trim()
      .min(1, 'Vui lòng chọn danh mục')
      .uuid('Danh mục không hợp lệ'),
    title: z
      .string()
      .trim()
      .min(1, 'Vui lòng nhập tiêu đề sản phẩm')
      .max(255, 'Tiêu đề tối đa 255 ký tự'),
    description: z
      .string()
      .trim()
      .min(1, 'Vui lòng nhập mô tả sản phẩm')
      .max(10000, 'Mô tả tối đa 10.000 ký tự'),
    condition: z.enum(['NEW', 'USED', 'LIKE_NEW']),
    images: z
      .array(productImageItemSchema)
      .max(20, 'Tối đa 20 ảnh cho mỗi sản phẩm')
      .superRefine((images, ctx) => {
        // Check duplicate URLs
        const seen = new Map<string, number>();
        let primaryCount = 0;

        images.forEach((img, index) => {
          const normalized = img.url.trim().toLowerCase();
          if (normalized) {
            const prevIndex = seen.get(normalized);
            if (prevIndex !== undefined) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: 'URL ảnh này bị trùng với ảnh khác',
                path: [index, 'url'],
              });
            } else {
              seen.set(normalized, index);
            }
          }
          if (img.isPrimary) {
            primaryCount += 1;
          }
        });

        if (primaryCount > 1) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Chỉ được chọn tối đa 1 ảnh chính',
            path: ['root'],
          });
        }
      }),
    specifications: z
      .array(productSpecificationItemSchema)
      .max(30, 'Tối đa 30 thông số chi tiết'),
    hasAppraisal: z.boolean(),
    appraisal: productAppraisalDraftSchema,
  })
  .superRefine((data, ctx) => {
    if (!data.hasAppraisal) return;
    const rawUrl = data.appraisal.documentUrl.trim();
    if (!rawUrl) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Vui lòng nhập đường dẫn tài liệu hoặc ảnh biên bản thẩm định',
        path: ['appraisal', 'documentUrl'],
      });
      return;
    }
    if (!validateHttpImageUrl(rawUrl)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Đường dẫn phải bắt đầu bằng http:// hoặc https:// hợp lệ',
        path: ['appraisal', 'documentUrl'],
      });
    }
  });

export type ProductFormValues = z.infer<typeof productFormSchema>;

/**
 * Radio-like primary selection: ensures at most 1 image has isPrimary = true.
 */
export function setPrimaryImageAt(
  images: ProductImageInput[],
  targetIndex: number
): ProductImageInput[] {
  return images.map((img, idx) => ({
    ...img,
    isPrimary: idx === targetIndex,
  }));
}

/**
 * Checks whether a product can transition to READY status.
 * Requires >= 1 image, valid URLs, and exactly 1 primary image.
 */
export function canTransitionToReady(images: ProductImageInput[]): {
  allowed: boolean;
  reason?: string;
} {
  if (!images || images.length === 0) {
    return {
      allowed: false,
      reason: 'Cần ít nhất 1 ảnh và chọn đúng 1 ảnh chính để chuyển sang trạng thái Sẵn sàng đấu giá (READY).',
    };
  }

  const hasInvalidUrl = images.some((img) => !validateHttpImageUrl(img.url));
  if (hasInvalidUrl) {
    return {
      allowed: false,
      reason: 'Tất cả ảnh phải có URL http/https hợp lệ trước khi chuyển sang READY.',
    };
  }

  const primaryCount = images.filter((img) => img.isPrimary).length;
  if (primaryCount !== 1) {
    return {
      allowed: false,
      reason: 'Cần chọn đúng 1 ảnh chính (isPrimary) để chuyển sang trạng thái Sẵn sàng đấu giá (READY).',
    };
  }

  return { allowed: true };
}

/**
 * Checks whether a product status allows editing, status toggling, or deletion.
 */
export function isProductEditable(status?: ProductStatus | string): {
  editable: boolean;
  reason?: string;
} {
  if (!status || status === 'DRAFT' || status === 'READY') {
    return { editable: true };
  }

  switch (status) {
    case 'RESERVED':
      return {
        editable: false,
        reason: 'Sản phẩm đang được giữ chỗ cho một phiên đấu giá nên không thể chỉnh sửa hoặc xóa.',
      };
    case 'IN_AUCTION':
      return {
        editable: false,
        reason: 'Sản phẩm đang trong phiên đấu giá trực tuyến nên không thể chỉnh sửa hoặc xóa.',
      };
    case 'SOLD':
      return {
        editable: false,
        reason: 'Sản phẩm đã được bán thành công nên không thể chỉnh sửa hoặc xóa.',
      };
    default:
      return {
        editable: false,
        reason: `Trạng thái hiện tại (${status}) không cho phép chỉnh sửa hoặc xóa.`,
      };
  }
}

export function normalizeSpecificationsForSubmit(
  specs: Array<Partial<ProductSpecification> | undefined> | undefined
): ProductSpecification[] {
  if (!Array.isArray(specs)) return [];
  return specs
    .map((item) => ({
      label: typeof item?.label === 'string' ? item.label.trim() : '',
      value: typeof item?.value === 'string' ? item.value.trim() : '',
    }))
    .filter((item) => item.label.length > 0 || item.value.length > 0);
}

export function normalizeAppraisalForSubmit(
  hasAppraisal: boolean,
  appraisal?: Partial<{
    documentUrl?: string;
    title?: string | null;
    issuer?: string | null;
    issuedAt?: string | null;
  }>
): ProductAppraisal | null {
  if (!hasAppraisal) return null;
  const documentUrl =
    typeof appraisal?.documentUrl === 'string'
      ? appraisal.documentUrl.trim()
      : '';
  if (!documentUrl) return null;
  const trimOpt = (val: unknown) => {
    if (typeof val !== 'string') return null;
    const t = val.trim();
    return t ? t : null;
  };
  return {
    documentUrl,
    title: trimOpt(appraisal?.title),
    issuer: trimOpt(appraisal?.issuer),
    issuedAt: trimOpt(appraisal?.issuedAt),
  };
}

function areSpecificationsEqual(
  left: ProductSpecification[],
  right: ProductSpecification[]
): boolean {
  if (left.length !== right.length) return false;
  for (let i = 0; i < left.length; i += 1) {
    if (
      left[i].label !== right[i].label ||
      left[i].value !== right[i].value
    ) {
      return false;
    }
  }
  return true;
}

function areAppraisalsEqual(
  left: ProductAppraisal | null,
  right: ProductAppraisal | null
): boolean {
  if (!left && !right) return true;
  if (!left || !right) return false;
  return (
    left.documentUrl === right.documentUrl &&
    (left.title ?? null) === (right.title ?? null) &&
    (left.issuer ?? null) === (right.issuer ?? null) &&
    (left.issuedAt ?? null) === (right.issuedAt ?? null)
  );
}

/**
 * Builds strict POST /api/products payload.
 * Never includes sellerId or status (BE sets sellerId from token and status to DRAFT).
 */
export function buildCreateProductPayload(values: ProductFormValues): CreateProductInput {
  const sanitizedImages = normalizeImagesForSubmit(values.images);
  const specs = normalizeSpecificationsForSubmit(values.specifications);
  const appraisal = normalizeAppraisalForSubmit(
    values.hasAppraisal,
    values.appraisal
  );
  return {
    categoryId: values.categoryId.trim(),
    title: values.title.trim(),
    description: values.description.trim(),
    condition: values.condition,
    images: sanitizedImages,
    ...(specs.length > 0 ? { specifications: specs } : {}),
    ...(appraisal ? { appraisal } : {}),
  };
}

/**
 * Builds strict PATCH /api/products/{id} payload.
 * Always includes full images array for atomic replacement on BE.
 * Only permits status DRAFT or READY when specified.
 */
export function buildUpdateProductPayload(
  values: ProductFormValues,
  targetStatus?: 'DRAFT' | 'READY'
): UpdateProductInput {
  const sanitizedImages = normalizeImagesForSubmit(values.images);
  const specs = normalizeSpecificationsForSubmit(values.specifications);
  const appraisal = normalizeAppraisalForSubmit(
    values.hasAppraisal,
    values.appraisal
  );
  const payload: UpdateProductInput = {
    categoryId: values.categoryId.trim(),
    title: values.title.trim(),
    description: values.description.trim(),
    condition: values.condition,
    images: sanitizedImages,
    specifications: specs,
    appraisal,
  };

  if (targetStatus === 'DRAFT' || targetStatus === 'READY') {
    payload.status = targetStatus;
  }

  return payload;
}

function areImageListsEqual(
  left: ProductImageInput[],
  right: ProductImageInput[]
): boolean {
  if (left.length !== right.length) return false;
  for (let i = 0; i < left.length; i += 1) {
    if (
      left[i].url.trim() !== right[i].url.trim() ||
      Boolean(left[i].isPrimary) !== Boolean(right[i].isPrimary)
    ) {
      return false;
    }
  }
  return true;
}

/**
 * Builds a minimal PATCH /api/products/{id} payload containing only changed fields ([P2-04]).
 * Returns {} when nothing has actually changed so the caller can prevent empty PATCH requests.
 */
export function buildProductPatchPayload(
  original: Product,
  values: ProductFormValues,
  targetStatus?: 'DRAFT' | 'READY'
): UpdateProductInput {
  const payload: UpdateProductInput = {};

  const nextCategoryId = values.categoryId.trim();
  if (nextCategoryId && nextCategoryId !== (original.categoryId ?? '').trim()) {
    payload.categoryId = nextCategoryId;
  }

  const nextTitle = values.title.trim();
  if (nextTitle !== (original.title ?? '').trim()) {
    payload.title = nextTitle;
  }

  const nextDescription = values.description.trim();
  if (nextDescription !== (original.description ?? '').trim()) {
    payload.description = nextDescription;
  }

  if (values.condition !== original.condition) {
    payload.condition = values.condition;
  }

  const nextImages = normalizeImagesForSubmit(values.images ?? []);
  const originalImages = normalizeImagesForSubmit(
    (original.images ?? []).map((img) => ({
      url: img.url,
      isPrimary: Boolean(img.isPrimary),
    }))
  );
  if (!areImageListsEqual(nextImages, originalImages)) {
    payload.images = nextImages;
  }

  const nextSpecs = normalizeSpecificationsForSubmit(values.specifications);
  const originalSpecs = normalizeSpecificationsForSubmit(original.specifications);
  if (!areSpecificationsEqual(nextSpecs, originalSpecs)) {
    payload.specifications = nextSpecs;
  }

  const nextAppraisal = normalizeAppraisalForSubmit(
    values.hasAppraisal,
    values.appraisal
  );
  const originalAppraisal = normalizeAppraisalForSubmit(
    Boolean(original.appraisal?.documentUrl),
    original.appraisal ?? undefined
  );
  if (!areAppraisalsEqual(nextAppraisal, originalAppraisal)) {
    payload.appraisal = nextAppraisal;
  }

  if (
    (targetStatus === 'DRAFT' || targetStatus === 'READY') &&
    targetStatus !== original.status
  ) {
    payload.status = targetStatus;
  }

  return payload;
}

export interface ProductFormDraftValues {
  categoryId?: string;
  title?: string;
  description?: string;
  condition?: ProductCondition;
  images?: Array<Partial<ProductImageInput> | undefined>;
  specifications?: Array<Partial<ProductSpecification> | undefined>;
  hasAppraisal?: boolean;
  appraisal?: Partial<{
    documentUrl?: string;
    title?: string;
    issuer?: string;
    issuedAt?: string;
  }>;
}

/**
 * Checks whether the product edit form has real, non-whitespace changes compared to the server record.
 */
export function hasProductFormChanges(
  original: Product | undefined,
  values: ProductFormDraftValues,
  targetStatus?: 'DRAFT' | 'READY'
): boolean {
  if (!original) return false;

  const normalizedValues: ProductFormValues = {
    categoryId: typeof values.categoryId === 'string' ? values.categoryId : '',
    title: typeof values.title === 'string' ? values.title : '',
    description: typeof values.description === 'string' ? values.description : '',
    condition: values.condition ?? original.condition,
    images: Array.isArray(values.images)
      ? values.images.map((img) => ({
          url: typeof img?.url === 'string' ? img.url : '',
          isPrimary: Boolean(img?.isPrimary),
        }))
      : [],
    specifications: normalizeSpecificationsForSubmit(values.specifications),
    hasAppraisal: Boolean(values.hasAppraisal),
    appraisal: {
      documentUrl:
        typeof values.appraisal?.documentUrl === 'string'
          ? values.appraisal.documentUrl
          : '',
      title:
        typeof values.appraisal?.title === 'string' ? values.appraisal.title : '',
      issuer:
        typeof values.appraisal?.issuer === 'string' ? values.appraisal.issuer : '',
      issuedAt:
        typeof values.appraisal?.issuedAt === 'string'
          ? values.appraisal.issuedAt
          : '',
    },
  };

  if (
    Boolean(values.hasAppraisal) !== Boolean(original.appraisal?.documentUrl)
  ) {
    return true;
  }

  const patch = buildProductPatchPayload(
    original,
    normalizedValues,
    targetStatus
  );
  return Object.keys(patch).length > 0;
}

function normalizeImagesForSubmit(images: ProductImageInput[]): ProductImageInput[] {
  let primaryAssigned = false;
  return images.map((img) => {
    const isPrimary = Boolean(img.isPrimary) && !primaryAssigned;
    if (isPrimary) {
      primaryAssigned = true;
    }
    return {
      url: img.url.trim(),
      isPrimary,
    };
  });
}

/**
 * Extracts HTTP status code from ApiError or Axios-like error objects.
 */
export function getErrorStatusCode(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') return undefined;
  if ('statusCode' in error && typeof (error as { statusCode?: unknown }).statusCode === 'number') {
    return (error as { statusCode: number }).statusCode;
  }
  if (
    'response' in error &&
    (error as { response?: { status?: unknown } }).response &&
    typeof (error as { response: { status?: unknown } }).response.status === 'number'
  ) {
    return (error as { response: { status: number } }).response.status;
  }
  return undefined;
}

