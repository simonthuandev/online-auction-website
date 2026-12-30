import axios, { type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';
import { tokenStorage } from '../lib/tokenStorage.ts';
import type { ApiErrorEnvelope } from '../contracts/api.generated.ts';

export const API_BASE_URL: string =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) ||
  'http://localhost:8080';

/**
 * Standardized API Error class wrapping backend error envelope:
 * { code: string, message: string, requestId?: string }
 */
export class ApiError extends Error {
  code: string;
  statusCode?: number;
  requestId?: string;
  response?: unknown;

  constructor(
    message: string,
    code = 'UNKNOWN_ERROR',
    statusCode?: number,
    requestId?: string,
    response?: unknown
  ) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.statusCode = statusCode;
    this.requestId = requestId;
    this.response = response;
  }
}

// Callbacks for auth events (e.g., syncing Redux state, reconnecting sockets)
type TokenRefreshCallback = (accessToken: string, refreshToken?: string) => void;
type AuthFailureCallback = (reason?: string) => void;
type ForbiddenCallback = (details?: { reason?: string }) => void;

let tokenRefreshedCallback: TokenRefreshCallback | null = null;
let authFailureCallback: AuthFailureCallback | null = null;
let forbiddenCallback: ForbiddenCallback | null = null;

export function setAuthCallbacks(callbacks: {
  onTokenRefreshed?: TokenRefreshCallback;
  onAuthFailure?: AuthFailureCallback;
  onForbidden?: ForbiddenCallback;
}) {
  if (callbacks.onTokenRefreshed) tokenRefreshedCallback = callbacks.onTokenRefreshed;
  if (callbacks.onAuthFailure) authFailureCallback = callbacks.onAuthFailure;
  if (callbacks.onForbidden) forbiddenCallback = callbacks.onForbidden;
}

/**
 * Single-Flight Refresh Token Promise Lock (Mutex)
 * Ensures that when multiple parallel requests receive 401, only ONE request to
 * POST /api/auth/refresh is triggered. The remaining requests await the single promise.
 */
let refreshPromise: Promise<string> | null = null;
let failureNotifiedForCurrentRefresh = false;

export interface RefreshAccessTokenOptions {
  notifyOnFailure?: boolean;
}

function getRefreshFailureReason(refreshErr: unknown): string {
  let reason = 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
  if (axios.isAxiosError(refreshErr)) {
    const rawRfData = refreshErr.response?.data;
    const rfData =
      rawRfData && typeof rawRfData === 'object'
        ? (rawRfData as Partial<ApiErrorEnvelope>)
        : undefined;
    const rfMsg = (typeof rfData?.message === 'string' ? rfData.message : '').toLowerCase();
    if (rfMsg.includes('inactive') || rfMsg.includes('bị khóa')) {
      reason = 'Tài khoản của bạn đã bị khóa hoặc không còn hoạt động';
    }
  }
  return reason;
}

function emitAuthFailureOnce(reason: string): void {
  if (failureNotifiedForCurrentRefresh) {
    return;
  }
  failureNotifiedForCurrentRefresh = true;
  authFailureCallback?.(reason);
}

/**
 * Performs a single-flight access token refresh using the stored refresh token.
 * Shared across Axios 401 interceptor and Socket.IO auth recovery.
 */
export async function refreshAccessToken(
  options?: RefreshAccessTokenOptions
): Promise<string> {
  try {
    if (!refreshPromise) {
      failureNotifiedForCurrentRefresh = false;
      refreshPromise = (async () => {
        const currentRefreshToken = tokenStorage.getRefreshToken();
        if (!currentRefreshToken) {
          throw new Error('No refresh token available');
        }

        // Raw call via un-intercepted axios instance to avoid loops
        const refreshBaseUrl = apiClient.defaults.baseURL || API_BASE_URL;
        const { data } = await axios.post<{ accessToken: string; refreshToken?: string }>(
          `${refreshBaseUrl}/api/auth/refresh`,
          { refreshToken: currentRefreshToken },
          { headers: { 'Content-Type': 'application/json' } }
        );

        if (!data?.accessToken) {
          throw new Error('No access token returned from refresh');
        }

        const nextRefreshToken = data.refreshToken || currentRefreshToken;

        // Update local storage
        tokenStorage.setTokens({
          accessToken: data.accessToken,
          refreshToken: nextRefreshToken,
        });

        // Trigger subscribers (e.g. Redux store, sockets)
        tokenRefreshedCallback?.(data.accessToken, nextRefreshToken);

        return data.accessToken;
      })().finally(() => {
        refreshPromise = null;
      });
    }

    return await refreshPromise;
  } catch (refreshErr) {
    tokenStorage.clear();
    if (options?.notifyOnFailure) {
      emitAuthFailureOnce(getRefreshFailureReason(refreshErr));
    }
    throw refreshErr;
  }
}

export const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request Interceptor: Attach Bearer token
apiClient.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = tokenStorage.getAccessToken();
    if (token && !config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Single-flight refresh token on 401 + error normalization
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config as (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;

    // Check if error is 401 Unauthorized
    if (error.response?.status === 401 && originalRequest) {
      // 1. Skip auto-refresh for logout and public auth endpoints so backend 401 errors pass through
      const requestUrl = originalRequest.url || '';
      const isPublicAuthRequest =
        requestUrl.includes('/api/auth/logout') ||
        requestUrl.includes('/api/auth/login') ||
        requestUrl.includes('/api/auth/register') ||
        requestUrl.includes('/api/auth/google');
      if (isPublicAuthRequest) {
        return Promise.reject(normalizeError(error));
      }

      // 2. Check if the error explicitly indicates account is locked or inactive
      const rawData = error.response.data;
      const errorData =
        rawData && typeof rawData === 'object'
          ? (rawData as Partial<ApiErrorEnvelope>)
          : undefined;
      const errorMsg = (typeof errorData?.message === 'string' ? errorData.message : '').toLowerCase();
      const errorCode = (typeof errorData?.code === 'string' ? errorData.code : '').toUpperCase();
      const isLockedAccount =
        errorCode === 'ACCOUNT_LOCKED' ||
        errorCode === 'USER_INACTIVE' ||
        errorMsg.includes('inactive') ||
        errorMsg.includes('bị khóa');

      if (isLockedAccount) {
        tokenStorage.clear();
        authFailureCallback?.('Tài khoản của bạn đã bị khóa hoặc không còn hoạt động');
        return Promise.reject(normalizeError(error));
      }

      // 3. If this request was already a refresh call or was already retried, fail permanently
      const isRefreshRequest = originalRequest.url?.includes('/api/auth/refresh');
      if (isRefreshRequest || originalRequest._retry) {
        tokenStorage.clear();
        authFailureCallback?.('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
        return Promise.reject(normalizeError(error));
      }

      originalRequest._retry = true;

      try {
        // Wait for the shared single-flight refresh promise to resolve
        const newAccessToken = await refreshAccessToken({ notifyOnFailure: false });

        // Replay original request with new token
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return apiClient(originalRequest);
      } catch (refreshErr) {
        emitAuthFailureOnce(getRefreshFailureReason(refreshErr));
        return Promise.reject(normalizeError(refreshErr));
      }
    }

    if (error.response?.status === 403) {
      const rawData = error.response.data;
      const details =
        rawData && typeof rawData === 'object'
          ? (rawData as { details?: { reason?: string } }).details
          : undefined;
      if (details?.reason !== 'DEPOSIT_REQUIRED') {
        forbiddenCallback?.(details);
      }
    }

    return Promise.reject(normalizeError(error));
  }
);

function getDefaultStatusFallback(status: number): { code: string; message: string } {
  switch (status) {
    case 401:
      return {
        code: 'UNAUTHORIZED',
        message: 'Phiên đăng nhập hết hạn',
      };
    case 403:
      return {
        code: 'FORBIDDEN',
        message: 'Bạn không có quyền thực hiện thao tác này',
      };
    case 404:
      return {
        code: 'NOT_FOUND',
        message: 'Không tìm thấy dữ liệu yêu cầu',
      };
    case 409:
      return {
        code: 'CONFLICT',
        message: 'Dữ liệu bị xung đột. Vui lòng tải lại và thử lại.',
      };
    case 429:
      return {
        code: 'TOO_MANY_REQUESTS',
        message: 'Quá nhiều yêu cầu. Vui lòng thử lại sau.',
      };
    case 501:
      return {
        code: 'FEATURE_NOT_IMPLEMENTED',
        message: 'Tính năng này chưa được cấu hình trên máy chủ.',
      };
    default:
      if (status >= 500) {
        return {
          code: 'SERVER_ERROR',
          message: 'Máy chủ đang gặp sự cố. Vui lòng thử lại sau.',
        };
      }
      return {
        code: `HTTP_${status}`,
        message: 'Yêu cầu không thành công',
      };
  }
}

/**
 * Normalizes backend error envelope, empty-body gateway responses (401/403),
 * and network errors into standard ApiError.
 */
export function normalizeError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error;
  }

  if (axios.isAxiosError(error)) {
    if (error.response) {
      const status = error.response.status;
      const rawData = error.response.data;
      const data =
        rawData && typeof rawData === 'object'
          ? (rawData as Partial<ApiErrorEnvelope>)
          : undefined;
      const fallback = getDefaultStatusFallback(status);

      const message =
        typeof data?.message === 'string' && data.message.trim().length > 0
          ? data.message.trim()
          : fallback.message;
      const code =
        typeof data?.code === 'string' && data.code.trim().length > 0
          ? data.code.trim()
          : fallback.code;
      const requestId =
        typeof data?.requestId === 'string' && data.requestId.trim().length > 0
          ? data.requestId.trim()
          : undefined;

      const apiError = new ApiError(message, code, status, requestId, rawData);
      apiError.stack = error.stack;
      return apiError;
    }

    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      const apiError = new ApiError(
        'Kết nối quá thời gian chờ. Vui lòng thử lại sau.',
        'ERR_TIMEOUT'
      );
      apiError.stack = error.stack;
      return apiError;
    }

    const apiError = new ApiError(
      'Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng hoặc thử lại sau.',
      error.code || 'ERR_NETWORK'
    );
    apiError.stack = error.stack;
    return apiError;
  }

  if (error instanceof Error) {
    return new ApiError(error.message || 'Đã có lỗi xảy ra', 'CLIENT_ERROR');
  }

  return new ApiError('Đã có lỗi xảy ra', 'UNKNOWN_ERROR');
}

export default apiClient;
