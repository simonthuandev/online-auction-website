import { apiClient } from './client.ts';
import type {
  User,
  PublicUserProfile,
  Tokens,
  Schema,
  operations,
} from '../contracts/api.generated.ts';

export type SellerApplication = Schema<'SellerApplication'>;

export type CreateSellerApplicationInput =
  operations['auth_post__api_seller-applications']['requestBody']['content']['application/json'];

export type RegisterInput =
  operations['auth_post__api_auth_register']['requestBody']['content']['application/json'];

export type LoginInput =
  operations['auth_post__api_auth_login']['requestBody']['content']['application/json'];

export type LogoutInput =
  operations['auth_post__api_auth_logout']['requestBody']['content']['application/json'];

export type UpdateProfileInput =
  operations['auth_patch__api_auth_me']['requestBody']['content']['application/json'];

export interface GoogleAuthUrlParams {
  redirectUri?: string;
  state?: string;
}

export interface GoogleAuthUrlResponse {
  url: string;
}

export interface GoogleLoginInput {
  code?: string;
  redirectUri?: string;
  idToken?: string;
}

export const authApi = {
  /**
   * Log in with email and password.
   * Calls POST /api/auth/login. Returns access and refresh tokens.
   */
  async login(data: LoginInput): Promise<Tokens> {
    const res = await apiClient.post<Tokens>('/api/auth/login', data);
    return res.data;
  },

  /**
   * Register a new user account.
   * Calls POST /api/auth/register. Returns created User model.
   */
  async register(data: RegisterInput): Promise<User> {
    const res = await apiClient.post<User>('/api/auth/register', data);
    return res.data;
  },

  /**
   * Fetch current authenticated user profile.
   * Calls GET /api/auth/me.
   */
  async getMe(): Promise<User> {
    const res = await apiClient.get<User>('/api/auth/me');
    return res.data;
  },

  /**
   * Update profile (name, avatarUrl).
   * Calls PATCH /api/auth/me.
   */
  async updateMe(data: UpdateProfileInput): Promise<User> {
    const res = await apiClient.patch<User>('/api/auth/me', data);
    return res.data;
  },

  /**
   * Log out current session by revoking the refresh token.
   * Calls POST /api/auth/logout with { refreshToken }.
   */
  async logout(data: LogoutInput): Promise<{ revoked: boolean }> {
    const res = await apiClient.post<{ revoked: boolean }>('/api/auth/logout', data);
    return res.data;
  },

  /**
   * Fetch Google OAuth authorization URL.
   * Calls GET /api/auth/google/url.
   */
  async getGoogleAuthUrl(
    params?: GoogleAuthUrlParams
  ): Promise<GoogleAuthUrlResponse> {
    const res = await apiClient.get<GoogleAuthUrlResponse>(
      '/api/auth/google/url',
      { params }
    );
    return res.data;
  },

  /**
   * Exchange Google authorization code (or ID token) for session tokens.
   * Calls POST /api/auth/google with strict schema properties.
   */
  async loginWithGoogle(data: GoogleLoginInput): Promise<Tokens> {
    const payload: GoogleLoginInput = {};
    if (data.code !== undefined) payload.code = data.code;
    if (data.redirectUri !== undefined) payload.redirectUri = data.redirectUri;
    if (data.idToken !== undefined) payload.idToken = data.idToken;
    const res = await apiClient.post<Tokens>('/api/auth/google', payload);
    return res.data;
  },

  /**
   * Fetch sanitized public profile of a user / seller.
   * Calls GET /api/users/{id}/public.
   */
  async getPublicUser(id: string): Promise<PublicUserProfile> {
    const res = await apiClient.get<PublicUserProfile>(
      `/api/users/${id}/public`
    );
    return res.data;
  },

  /**
   * Refresh access & refresh tokens.
   * Calls POST /api/auth/refresh. Returns { accessToken, refreshToken }.
   */
  async refreshTokens(refreshToken: string): Promise<Tokens> {
    const res = await apiClient.post<Tokens>('/api/auth/refresh', {
      refreshToken,
    });
    return res.data;
  },

  /**
   * Submit 1-step Seller KYC application (business license).
   * Calls POST /api/seller-applications.
   */
  async createSellerApplication(
    data: CreateSellerApplicationInput
  ): Promise<SellerApplication> {
    const res = await apiClient.post<SellerApplication>(
      '/api/seller-applications',
      data
    );
    return res.data;
  },

  /**
   * Fetch latest Seller application of current user (404 if none).
   * Calls GET /api/seller-applications/me.
   */
  async getMySellerApplication(): Promise<SellerApplication> {
    const res = await apiClient.get<SellerApplication>(
      '/api/seller-applications/me'
    );
    return res.data;
  },
};
