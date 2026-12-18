export type AppraisalPreviewKind =
  | 'google-drive'
  | 'pdf'
  | 'image'
  | 'external';

export interface ResolvedAppraisalPreview {
  kind: AppraisalPreviewKind;
  embedUrl: string | null;
  googleViewerUrl?: string;
  originalUrl: string;
  hostLabel: string;
}

const IMAGE_EXT_REGEX = /\.(jpe?g|png|webp|gif|bmp|avif)$/i;
const PDF_EXT_REGEX = /\.pdf$/i;

/**
 * Resolves a seller-provided appraisal document URL (Google Drive, PDF, Cloudinary image, or web page)
 * into a safe embeddable preview URL and metadata. Rejects non-http(s) URLs.
 */
export function resolveAppraisalPreview(
  rawUrl?: string | null
): ResolvedAppraisalPreview | null {
  const trimmed = rawUrl?.trim() ?? '';
  if (!trimmed || trimmed.length > 2048) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return null;
  }

  const hostname = parsed.hostname.toLowerCase();
  const pathname = parsed.pathname;

  // 1. Google Drive file links -> /file/d/<ID>/preview
  if (hostname === 'drive.google.com') {
    const fileMatch = pathname.match(/\/file\/d\/([^/]+)/);
    const idParam = parsed.searchParams.get('id');
    const fileId = fileMatch?.[1] || idParam;
    if (fileId && /^[A-Za-z0-9_-]+$/.test(fileId)) {
      return {
        kind: 'google-drive',
        embedUrl: `https://drive.google.com/file/d/${fileId}/preview`,
        originalUrl: trimmed,
        hostLabel: 'Google Drive',
      };
    }
  }

  // 2. Google Docs / Sheets / Slides -> /<type>/d/<ID>/preview
  if (hostname === 'docs.google.com') {
    const docMatch = pathname.match(
      /^\/(document|spreadsheets|presentation)\/d\/([^/]+)/
    );
    if (docMatch && /^[A-Za-z0-9_-]+$/.test(docMatch[2])) {
      return {
        kind: 'google-drive',
        embedUrl: `https://docs.google.com/${docMatch[1]}/d/${docMatch[2]}/preview`,
        originalUrl: trimmed,
        hostLabel: 'Google Docs',
      };
    }
  }

  // 3. Direct PDF files or Cloudinary raw uploads
  if (
    PDF_EXT_REGEX.test(pathname) ||
    (hostname === 'res.cloudinary.com' && pathname.includes('/raw/upload/'))
  ) {
    const baseWithoutHash = trimmed.split('#')[0] ?? trimmed;
    return {
      kind: 'pdf',
      embedUrl: `${baseWithoutHash}#toolbar=1&navpanes=0&view=FitH`,
      googleViewerUrl: `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(
        trimmed
      )}`,
      originalUrl: trimmed,
      hostLabel: 'Tài liệu PDF',
    };
  }

  // 4. Direct image files or Cloudinary image uploads
  if (
    IMAGE_EXT_REGEX.test(pathname) ||
    (hostname === 'res.cloudinary.com' && pathname.includes('/image/upload/'))
  ) {
    return {
      kind: 'image',
      embedUrl: trimmed,
      originalUrl: trimmed,
      hostLabel: 'Ảnh chứng từ',
    };
  }

  // 5. Fallback external URL
  return {
    kind: 'external',
    embedUrl: null,
    originalUrl: trimmed,
    hostLabel: hostname.replace(/^www\./, ''),
  };
}
