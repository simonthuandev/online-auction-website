import { ApiError, normalizeError } from '../../../api/client.ts';
import { getSafeRedirectUrl } from '../../../lib/redirect.ts';

const WEB_OAUTH_STATE_KEY = 'auctionhub_google_oauth_state';
const WEB_OAUTH_REDIRECT_KEY = 'auctionhub_google_oauth_redirect';
const ALLOWED_MOBILE_PROTOCOLS = ['exp:', 'exps:', 'auctionapp:'] as const;

export interface MobileRelayState {
  p: 'mobile';
  n: string;
  r: string;
}

/**
 * Resolves the Google OAuth redirectUri registered with Backend / Google Console.
 * Uses VITE_GOOGLE_REDIRECT_URI if configured, otherwise `${window.location.origin}/auth/google/callback`.
 */
export function getGoogleRedirectUri(): string {
  const configured =
    typeof import.meta !== 'undefined'
      ? import.meta.env?.VITE_GOOGLE_REDIRECT_URI
      : undefined;

  if (typeof configured === 'string' && configured.trim().length > 0) {
    return configured.trim();
  }

  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/auth/google/callback`;
  }

  return 'http://localhost:5173/auth/google/callback';
}

/**
 * Generates an unpredictable CSRF state token (1–512 chars per OpenAPI contract).
 */
export function generateOAuthState(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }

  const bytes = new Uint8Array(16);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function getDefaultSessionStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage;
    }
  } catch {
    // Ignore restricted sessionStorage environments
  }
  return null;
}

/**
 * Stores CSRF state and safe post-login redirect path before leaving to Google.
 */
export function saveWebOAuthContext(
  state: string,
  redirectTo?: string | null,
  storage: Storage | null = getDefaultSessionStorage()
): void {
  if (!storage) return;
  const safeRedirect = getSafeRedirectUrl(redirectTo, '/');
  try {
    storage.setItem(WEB_OAUTH_STATE_KEY, state);
    storage.setItem(WEB_OAUTH_REDIRECT_KEY, safeRedirect);
  } catch {
    // Ignore storage quota/security errors
  }
}

/**
 * Validates and consumes single-use CSRF state from sessionStorage.
 */
export function consumeWebOAuthContext(
  receivedState: string | null,
  storage: Storage | null = getDefaultSessionStorage()
): { valid: boolean; redirectTo: string } {
  if (!storage) {
    return { valid: false, redirectTo: '/' };
  }

  try {
    const storedState = storage.getItem(WEB_OAUTH_STATE_KEY);
    const storedRedirect = storage.getItem(WEB_OAUTH_REDIRECT_KEY);
    storage.removeItem(WEB_OAUTH_STATE_KEY);
    storage.removeItem(WEB_OAUTH_REDIRECT_KEY);

    const valid = Boolean(
      storedState &&
        receivedState &&
        storedState.length > 0 &&
        storedState === receivedState
    );

    return {
      valid,
      redirectTo: getSafeRedirectUrl(storedRedirect, '/'),
    };
  } catch {
    return { valid: false, redirectTo: '/' };
  }
}

/**
 * Strict allowlist check for mobile OAuth relay deep-link targets.
 * Only permits exp:// (Expo Go) and auctionapp:// (native app scheme).
 */
export function isAllowedMobileReturnUrl(rawUrl: string): boolean {
  if (typeof rawUrl !== 'string' || rawUrl.length === 0 || rawUrl.length > 2048) {
    return false;
  }

  if (/\s/.test(rawUrl)) {
    return false;
  }

  for (let i = 0; i < rawUrl.length; i += 1) {
    const code = rawUrl.charCodeAt(i);
    if (code <= 32 || code === 127) {
      return false;
    }
  }

  if (!/^(exp|exps|auctionapp):\/\//i.test(rawUrl)) {
    return false;
  }

  try {
    const parsed = new URL(rawUrl);
    return (ALLOWED_MOBILE_PROTOCOLS as readonly string[]).includes(
      parsed.protocol.toLowerCase()
    );
  } catch {
    return false;
  }
}

function decodeBase64UrlUtf8(input: string): string | null {
  if (!input || input.length > 512 || !/^[A-Za-z0-9\-_]+=*$/.test(input)) {
    return null;
  }

  try {
    const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + '='.repeat(padLen);
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

/**
 * Decodes and validates mobile relay OAuth state: base64url({ p: 'mobile', n, r }).
 * Returns null if the state is not a valid mobile relay payload or fails the URL allowlist.
 */
export function parseMobileRelayState(
  rawState?: string | null
): MobileRelayState | null {
  if (!rawState || typeof rawState !== 'string' || rawState.length > 512) {
    return null;
  }

  const decoded = decodeBase64UrlUtf8(rawState.trim());
  if (!decoded) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(decoded);
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return null;
  }

  const candidate = parsed as Record<string, unknown>;
  if (candidate.p !== 'mobile') return null;
  if (
    typeof candidate.n !== 'string' ||
    candidate.n.trim().length < 1 ||
    candidate.n.length > 128
  ) {
    return null;
  }
  if (typeof candidate.r !== 'string' || !isAllowedMobileReturnUrl(candidate.r)) {
    return null;
  }

  return {
    p: 'mobile',
    n: candidate.n,
    r: candidate.r,
  };
}

/**
 * Builds a validated mobile deep-link callback URL forwarding OAuth query parameters.
 */
export function buildMobileRelayRedirectUrl(
  returnUrl: string,
  searchParams: URLSearchParams
): string | null {
  if (!isAllowedMobileReturnUrl(returnUrl)) {
    return null;
  }

  const forwarded = new URLSearchParams();
  for (const key of ['code', 'state', 'error', 'error_description']) {
    const val = searchParams.get(key);
    if (val !== null) {
      forwarded.set(key, val);
    }
  }

  const queryString = forwarded.toString();
  if (!queryString) {
    return returnUrl;
  }

  const separator = returnUrl.includes('?') ? '&' : '?';
  return `${returnUrl}${separator}${queryString}`;
}

/**
 * Detects whether the current browser is running on Android.
 */
export function isAndroidBrowser(userAgent?: string): boolean {
  const ua =
    typeof userAgent === 'string'
      ? userAgent
      : typeof navigator !== 'undefined' && typeof navigator.userAgent === 'string'
        ? navigator.userAgent
        : '';
  return /Android/i.test(ua);
}

/**
 * Converts a validated mobile deep-link URL into an Android Chrome Intent URI
 * targeting Expo Go (`host.exp.exponent`) for `exp://` / `exps://` links or the
 * custom scheme (`auctionapp://`) so Chrome Custom Tabs reliably return to the app.
 */
export function buildAndroidIntentRedirectUrl(mobileUrl: string): string | null {
  if (!isAllowedMobileReturnUrl(mobileUrl)) {
    return null;
  }

  const match = mobileUrl.match(/^(exp|exps|auctionapp):\/\/(.+)$/i);
  if (!match) {
    return null;
  }

  const scheme = match[1].toLowerCase();
  const remainder = match[2];
  if (scheme === 'exp' || scheme === 'exps') {
    return `intent://${remainder}#Intent;scheme=${scheme};package=host.exp.exponent;end`;
  }
  return `intent://${remainder}#Intent;scheme=${scheme};end`;
}

/**
 * Detects whether an auth error indicates an inactive or locked user account.
 */
export function isInactiveAccountError(err: unknown): boolean {
  const apiErr = err instanceof ApiError ? err : normalizeError(err);
  const code = (apiErr.code || '').toUpperCase();
  const msgLower = (apiErr.message || '').toLowerCase();

  return (
    code === 'ACCOUNT_LOCKED' ||
    code === 'USER_INACTIVE' ||
    msgLower.includes('inactive') ||
    msgLower.includes('bị khóa')
  );
}

/**
 * Maps local login, registration, and Google OAuth backend errors into clear Vietnamese UX copy.
 */
export function mapAuthErrorMessage(
  err: unknown,
  context: 'login' | 'register' | 'google'
): string {
  const apiErr = err instanceof ApiError ? err : normalizeError(err);
  const status = apiErr.statusCode;
  const code = (apiErr.code || '').toUpperCase();
  const rawMessage = apiErr.message || '';
  const msgLower = rawMessage.toLowerCase();

  if (status === 501 || code === 'FEATURE_NOT_IMPLEMENTED') {
    return context === 'google'
      ? 'Đăng nhập Google hiện chưa được bật trên máy chủ.'
      : 'Tính năng này chưa được cấu hình trên máy chủ.';
  }

  if (status === 502 && context === 'google') {
    return 'Không thể kết nối máy chủ Google lúc này, vui lòng thử lại sau.';
  }

  if (isInactiveAccountError(apiErr)) {
    return 'Tài khoản của bạn đã bị khóa hoặc không còn hoạt động. Vui lòng liên hệ quản trị viên.';
  }

  if (context === 'login') {
    if (status === 401 || code === 'UNAUTHORIZED') {
      if (
        msgLower.includes('google sign-in') ||
        msgLower.includes('continue with google')
      ) {
        return 'Tài khoản này sử dụng đăng nhập Google. Vui lòng bấm "Tiếp tục với Google".';
      }
      return 'Email hoặc mật khẩu không chính xác. Vui lòng kiểm tra lại.';
    }

    if (status === 403 || code === 'FORBIDDEN') {
      return 'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.';
    }

    return rawMessage || 'Đăng nhập không thành công. Vui lòng thử lại.';
  }

  if (context === 'register') {
    if (status === 409 || code === 'CONFLICT') {
      if (
        msgLower.includes('already exists with google') ||
        msgLower.includes('sign in with google')
      ) {
        return 'Email này đã được tạo bằng Google. Vui lòng chuyển sang đăng nhập với Google.';
      }
      return 'Địa chỉ email này đã được sử dụng trên hệ thống. Vui lòng đăng nhập hoặc sử dụng email khác.';
    }

    if (status === 400 || code === 'INVALID_REQUEST') {
      return rawMessage || 'Thông tin đăng ký không hợp lệ. Vui lòng kiểm tra lại.';
    }

    return rawMessage || 'Đăng ký không thành công. Vui lòng thử lại.';
  }

  // context === 'google'
  if (status === 409 || code === 'CONFLICT') {
    if (
      msgLower.includes('another google account') ||
      msgLower.includes('already linked')
    ) {
      return 'Email này đã được liên kết với một tài khoản Google khác.';
    }
    return rawMessage || 'Email này đang xung đột với tài khoản Google khác.';
  }

  if (status === 401 || code === 'UNAUTHORIZED') {
    if (msgLower.includes('not verified')) {
      return 'Email tài khoản Google của bạn chưa được xác minh. Vui lòng xác minh với Google và thử lại.';
    }
    if (
      msgLower.includes('authorization code') ||
      msgLower.includes('expired') ||
      msgLower.includes('invalid')
    ) {
      return 'Mã xác thực Google không hợp lệ hoặc đã hết hạn. Vui lòng thử đăng nhập lại.';
    }
    return rawMessage || 'Xác thực Google không thành công. Vui lòng thử lại.';
  }

  if (status === 403 || code === 'FORBIDDEN') {
    return 'Tài khoản của bạn đã bị khóa hoặc không có quyền truy cập.';
  }

  return rawMessage || 'Đăng nhập với Google không thành công. Vui lòng thử lại.';
}
