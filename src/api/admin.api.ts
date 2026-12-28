import { apiClient } from './client.ts';
import type {
  Category,
  Order,
  OrderPage,
  OrderStatus,
  Payment,
  PaymentStatus,
  Schema,
  User,
  UserRole,
  operations,
} from '../contracts/api.generated.ts';

export type CodPaymentItem = Schema<'CodPaymentItem'>;
export type CodPaymentPage = Schema<'CodPaymentPage'>;
export type AdminUser = Schema<'AdminUser'>;
export type AdminUserPage = Schema<'AdminUserPage'>;
export type SellerApplication = Schema<'SellerApplication'>;
export type SellerApplicationPage = Schema<'SellerApplicationPage'>;
export type SellerApplicationStatus = SellerApplication['status'];

export type ReviewSellerApplicationInput =
  operations['auth_patch__api_admin_seller-applications_id_review']['requestBody']['content']['application/json'];

export interface AdminOrderListParams {
  page?: number;
  pageSize?: number;
  status?: OrderStatus;
  paymentMethod?: NonNullable<Payment['paymentMethod']>;
  search?: string;
}

export interface AdminSellerApplicationListParams {
  page?: number;
  pageSize?: number;
  status?: SellerApplicationStatus;
}

export interface AdminCodListParams {
  page?: number;
  pageSize?: number;
  status?: PaymentStatus;
  search?: string;
}

export interface AdminUserListParams {
  page?: number;
  pageSize?: number;
  search?: string;
  role?: UserRole;
  isActive?: 'true' | 'false';
  isEmailVerified?: 'true' | 'false';
}

export interface CreateCategoryPayload {
  name: string;
  description?: string;
}

export interface UpdateCategoryPayload {
  name?: string;
  description?: string;
}

export interface DeleteCategoryResponse {
  deleted: boolean;
}

export const adminApi = {
  /**
   * Admin: create a new category.
   * Calls POST /api/categories.
   */
  async createCategory(payload: CreateCategoryPayload): Promise<Category> {
    const body: CreateCategoryPayload = {
      name: payload.name.trim(),
    };
    const trimmedDesc = payload.description?.trim();
    if (trimmedDesc) {
      body.description = trimmedDesc;
    }

    const res = await apiClient.post<Category>('/api/categories', body);
    return res.data;
  },

  /**
   * Admin: update category fields.
   * Calls PATCH /api/categories/{id}.
   */
  async updateCategory(
    id: string,
    payload: UpdateCategoryPayload
  ): Promise<Category> {
    const body: UpdateCategoryPayload = {};
    if (payload.name !== undefined) {
      body.name = payload.name.trim();
    }
    if (payload.description !== undefined) {
      body.description = payload.description.trim();
    }

    const res = await apiClient.patch<Category>(`/api/categories/${id}`, body);
    return res.data;
  },

  /**
   * Admin: delete a category (rejected with 409 if used by products).
   * Calls DELETE /api/categories/{id}.
   */
  async deleteCategory(id: string): Promise<DeleteCategoryResponse> {
    const res = await apiClient.delete<DeleteCategoryResponse>(
      `/api/categories/${id}`
    );
    return res.data;
  },

  /**
   * Admin: update user role (USER | SELLER | ADMIN).
   * Calls PATCH /api/admin/users/{id}/role.
   */
  async updateUserRole(userId: string, role: UserRole): Promise<User> {
    const res = await apiClient.patch<User>(
      `/api/admin/users/${userId}/role`,
      { role }
    );
    return res.data;
  },

  /**
   * Admin: list paginated COD payments with optional status/search filters.
   * Calls GET /api/admin/payments/cod.
   */
  async getCodPayments(params?: AdminCodListParams): Promise<CodPaymentPage> {
    const query: Record<string, string | number> = {};
    if (params?.page) query.page = params.page;
    if (params?.pageSize) query.pageSize = params.pageSize;
    if (params?.status) query.status = params.status;
    const trimmedSearch = params?.search?.trim();
    if (trimmedSearch) query.search = trimmedSearch;

    const res = await apiClient.get<CodPaymentPage>('/api/admin/payments/cod', {
      params: query,
    });
    return res.data;
  },

  /**
   * Admin: list paginated users with search & role/status/verification filters.
   * Calls GET /api/admin/users.
   */
  async getUsers(params?: AdminUserListParams): Promise<AdminUserPage> {
    const query: Record<string, string | number> = {};
    if (params?.page) query.page = params.page;
    if (params?.pageSize) query.pageSize = params.pageSize;
    const trimmedSearch = params?.search?.trim();
    if (trimmedSearch) query.search = trimmedSearch;
    if (params?.role) query.role = params.role;
    if (params?.isActive) query.isActive = params.isActive;
    if (params?.isEmailVerified) query.isEmailVerified = params.isEmailVerified;

    const res = await apiClient.get<AdminUserPage>('/api/admin/users', {
      params: query,
    });
    return res.data;
  },

  /**
   * Admin: activate or deactivate (ban) a user account.
   * Calls PATCH /api/admin/users/{id}/status.
   */
  async updateUserStatus(userId: string, isActive: boolean): Promise<AdminUser> {
    const res = await apiClient.patch<AdminUser>(
      `/api/admin/users/${userId}/status`,
      { isActive }
    );
    return res.data;
  },

  /**
   * Admin: list all platform orders (Online & COD) with filters.
   * Calls GET /api/admin/orders.
   */
  async getAdminOrders(params?: AdminOrderListParams): Promise<OrderPage> {
    const query: Record<string, string | number> = {};
    if (params?.page) query.page = params.page;
    if (params?.pageSize) query.pageSize = params.pageSize;
    if (params?.status) query.status = params.status;
    if (params?.paymentMethod) query.paymentMethod = params.paymentMethod;
    const trimmedSearch = params?.search?.trim();
    if (trimmedSearch) query.search = trimmedSearch;

    const res = await apiClient.get<OrderPage>('/api/admin/orders', {
      params: query,
    });
    return res.data;
  },

  /**
   * Admin: confirm delivery and complete order (handles both Online PAID & COD PENDING_PAYMENT).
   * Calls POST /api/admin/orders/{id}/deliver.
   */
  async deliverAdminOrder(
    orderId: string,
    deliveryNote?: string
  ): Promise<Order> {
    const body = deliveryNote?.trim()
      ? { deliveryNote: deliveryNote.trim() }
      : {};
    const res = await apiClient.post<Order>(
      `/api/admin/orders/${orderId}/deliver`,
      body
    );
    return res.data;
  },

  /**
   * Admin: cancel overdue PENDING_PAYMENT order, forfeit deposit, and return product to READY.
   * Calls POST /api/admin/orders/{id}/cancel-default.
   */
  async cancelDefaultAdminOrder(
    orderId: string,
    reason: string
  ): Promise<Order> {
    const res = await apiClient.post<Order>(
      `/api/admin/orders/${orderId}/cancel-default`,
      { reason: reason.trim() }
    );
    return res.data;
  },

  /**
   * Admin: list seller KYC applications with optional status filter.
   * Calls GET /api/admin/seller-applications.
   */
  async getAdminSellerApplications(
    params?: AdminSellerApplicationListParams
  ): Promise<SellerApplicationPage> {
    const query: Record<string, string | number> = {};
    if (params?.page) query.page = params.page;
    if (params?.pageSize) query.pageSize = params.pageSize;
    if (params?.status) query.status = params.status;

    const res = await apiClient.get<SellerApplicationPage>(
      '/api/admin/seller-applications',
      { params: query }
    );
    return res.data;
  },

  /**
   * Admin: approve or reject a seller KYC application.
   * Calls PATCH /api/admin/seller-applications/{id}/review.
   */
  async reviewSellerApplication(
    applicationId: string,
    input: ReviewSellerApplicationInput
  ): Promise<SellerApplication> {
    const res = await apiClient.patch<SellerApplication>(
      `/api/admin/seller-applications/${applicationId}/review`,
      input
    );
    return res.data;
  },
};
