import { apiClient } from './client.ts';
import type { Category, User, UserRole } from '../contracts/api.generated.ts';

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
};
