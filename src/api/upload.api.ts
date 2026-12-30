import { ApiError, apiClient, normalizeError } from './client.ts';
import type { CloudinarySignature } from '../contracts/api.generated.ts';

export type UploadPurpose = 'product' | 'avatar' | 'kyc';

export const DEFAULT_ALLOWED_IMAGE_FORMATS = [
  'jpg',
  'jpeg',
  'png',
  'webp',
] as const;

export const DEFAULT_MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

export interface ImageFileLike {
  name: string;
  type: string;
  size: number;
}

function isFormatAllowed(
  format: string,
  allowedSet: ReadonlySet<string>
): boolean {
  const normalized = format.trim().toLowerCase();
  if (!normalized) return false;
  if (normalized === 'jpg' || normalized === 'jpeg') {
    return allowedSet.has('jpg') || allowedSet.has('jpeg');
  }
  return allowedSet.has(normalized);
}

/**
 * Validates image file format (jpg/jpeg/png/webp) and size (<= 5MB by default).
 */
export function validateImageFile(
  file: ImageFileLike,
  allowedFormats: readonly string[] = DEFAULT_ALLOWED_IMAGE_FORMATS,
  maxFileSizeBytes: number = DEFAULT_MAX_IMAGE_SIZE_BYTES
): { valid: boolean; error?: string } {
  if (!file || !Number.isFinite(file.size) || file.size <= 0) {
    return {
      valid: false,
      error: 'Tệp ảnh rỗng hoặc không hợp lệ.',
    };
  }

  const maxBytes =
    Number.isFinite(maxFileSizeBytes) && maxFileSizeBytes > 0
      ? maxFileSizeBytes
      : DEFAULT_MAX_IMAGE_SIZE_BYTES;

  if (file.size > maxBytes) {
    const rawMb = maxBytes / (1024 * 1024);
    const maxMbLabel = Number.isInteger(rawMb)
      ? String(rawMb)
      : rawMb.toFixed(1);
    return {
      valid: false,
      error: `Dung lượng ảnh vượt quá giới hạn ${maxMbLabel} MB.`,
    };
  }

  const effectiveFormats =
    allowedFormats.length > 0 ? allowedFormats : DEFAULT_ALLOWED_IMAGE_FORMATS;
  const allowedSet = new Set(
    effectiveFormats.map((fmt) => fmt.trim().toLowerCase()).filter(Boolean)
  );
  const formatListLabel = effectiveFormats
    .map((fmt) => fmt.trim().toUpperCase())
    .join(', ');

  const mime = (file.type || '').trim().toLowerCase();
  if (mime) {
    if (!mime.startsWith('image/')) {
      return {
        valid: false,
        error: `Chỉ hỗ trợ tệp ảnh (${formatListLabel}).`,
      };
    }
    const mimeSubtype = mime.slice('image/'.length).split(';')[0]?.trim() ?? '';
    if (!isFormatAllowed(mimeSubtype, allowedSet)) {
      return {
        valid: false,
        error: `Định dạng ảnh không được hỗ trợ. Chỉ chấp nhận: ${formatListLabel}.`,
      };
    }
  }

  const fileName = (file.name || '').trim();
  const dotIdx = fileName.lastIndexOf('.');
  const ext = dotIdx > 0 ? fileName.slice(dotIdx + 1).toLowerCase() : '';
  if (ext && !isFormatAllowed(ext, allowedSet)) {
    return {
      valid: false,
      error: `Định dạng ảnh không được hỗ trợ. Chỉ chấp nhận: ${formatListLabel}.`,
    };
  }

  if (!mime && !ext) {
    return {
      valid: false,
      error: `Không thể xác định định dạng ảnh. Chỉ chấp nhận: ${formatListLabel}.`,
    };
  }

  return { valid: true };
}

/**
 * Requests a signed Cloudinary upload payload from backend.
 * Calls POST /api/uploads/cloudinary-signature.
 */
export async function requestCloudinarySignature(
  purpose: UploadPurpose
): Promise<CloudinarySignature> {
  const res = await apiClient.post<CloudinarySignature>(
    '/api/uploads/cloudinary-signature',
    { purpose }
  );
  return res.data;
}

/**
 * Performs direct signed upload to Cloudinary without sending Authorization
 * or manually overriding multipart Content-Type headers.
 */
export async function uploadImageToCloudinary(
  purpose: UploadPurpose,
  file: File | (Blob & ImageFileLike)
): Promise<string> {
  const sig = await requestCloudinarySignature(purpose);
  const allowedFormats =
    sig.allowedFormats?.length > 0
      ? sig.allowedFormats
      : DEFAULT_ALLOWED_IMAGE_FORMATS;
  const maxFileSizeBytes =
    typeof sig.maxFileSizeBytes === 'number' && sig.maxFileSizeBytes > 0
      ? sig.maxFileSizeBytes
      : DEFAULT_MAX_IMAGE_SIZE_BYTES;

  const validation = validateImageFile(file, allowedFormats, maxFileSizeBytes);
  if (!validation.valid) {
    throw new ApiError(
      validation.error || 'Tệp ảnh không hợp lệ.',
      'INVALID_FILE',
      400
    );
  }

  const formData = new FormData();
  formData.append('file', file, file.name || 'upload.jpg');
  formData.append('api_key', sig.apiKey);
  formData.append('timestamp', String(sig.timestamp));
  formData.append('signature', sig.signature);
  formData.append('folder', sig.folder);
  formData.append('allowed_formats', allowedFormats.join(','));
  formData.append('unique_filename', 'true');

  let response: Response;
  try {
    response = await fetch(sig.uploadUrl, {
      method: 'POST',
      body: formData,
    });
  } catch (err) {
    const apiErr = new ApiError(
      'Không thể kết nối tới máy chủ tải ảnh. Bạn vẫn có thể dán URL ảnh trực tiếp.',
      'ERR_NETWORK'
    );
    if (err instanceof Error) {
      apiErr.stack = err.stack;
    }
    throw apiErr;
  }

  const jsonBody = (await response.json().catch(() => null)) as {
    secure_url?: unknown;
    message?: unknown;
    error?: { message?: unknown };
  } | null;

  if (!response.ok) {
    const upstreamMsg =
      typeof jsonBody?.error?.message === 'string'
        ? jsonBody.error.message
        : typeof jsonBody?.message === 'string'
          ? jsonBody.message
          : undefined;
    throw new ApiError(
      upstreamMsg || 'Tải ảnh lên Cloudinary thất bại.',
      'CLOUDINARY_UPLOAD_FAILED',
      response.status,
      undefined,
      jsonBody
    );
  }

  const secureUrl =
    typeof jsonBody?.secure_url === 'string' ? jsonBody.secure_url.trim() : '';
  if (!secureUrl || !/^https?:\/\/.+/i.test(secureUrl)) {
    throw new ApiError(
      'Phản hồi tải ảnh không chứa URL hợp lệ.',
      'CLOUDINARY_INVALID_RESPONSE',
      response.status,
      undefined,
      jsonBody
    );
  }

  return secureUrl;
}

/**
 * Maps Cloudinary / backend upload errors into user-friendly Vietnamese guidance,
 * keeping manual URL fallback explicit when 501 FEATURE_NOT_IMPLEMENTED occurs.
 */
export function mapUploadErrorMessage(err: unknown): string {
  const apiErr = err instanceof ApiError ? err : normalizeError(err);
  const status = apiErr.statusCode;
  const code = (apiErr.code || '').toUpperCase();

  if (status === 501 || code === 'FEATURE_NOT_IMPLEMENTED') {
    return 'Tải ảnh Cloudinary chưa được cấu hình. Bạn vẫn có thể dán URL ảnh trực tiếp.';
  }

  if (status === 403 || code === 'FORBIDDEN') {
    return 'Bạn không có quyền tải ảnh cho mục đích này.';
  }

  if (status === 401 || code === 'UNAUTHORIZED') {
    return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
  }

  return (
    apiErr.message ||
    'Không thể tải ảnh lên lúc này. Bạn vẫn có thể dán URL ảnh trực tiếp.'
  );
}

export const uploadApi = {
  requestCloudinarySignature,
  validateImageFile,
  uploadImageToCloudinary,
  mapUploadErrorMessage,
};
