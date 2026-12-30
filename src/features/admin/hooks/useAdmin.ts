import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type {
  Category,
  CategoryPage,
  Order,
  OrderPage,
  Payment,
  User,
  UserRole,
} from '@/contracts/api.generated';
import {
  adminApi,
  type AdminCodListParams,
  type AdminOrderListParams,
  type AdminSellerApplicationListParams,
  type AdminUser,
  type AdminUserListParams,
  type AdminUserPage,
  type CodPaymentPage,
  type CreateCategoryPayload,
  type DeleteCategoryResponse,
  type ReviewSellerApplicationInput,
  type SellerApplication,
  type SellerApplicationPage,
  type UpdateCategoryPayload,
} from '@/api/admin.api';
import { paymentApi } from '@/api/payment.api';
import { productApi, type CategoryListParams } from '@/api/product.api';

export const ADMIN_QUERY_KEYS = {
  categories: (params?: CategoryListParams) =>
    ['admin', 'categories', params] as const,
  codPaymentsRoot: ['admin', 'cod-payments'] as const,
  codPayments: (params?: AdminCodListParams) =>
    params === undefined
      ? (['admin', 'cod-payments'] as const)
      : (['admin', 'cod-payments', params] as const),
  usersRoot: ['admin', 'users'] as const,
  users: (params?: AdminUserListParams) =>
    params === undefined
      ? (['admin', 'users'] as const)
      : (['admin', 'users', params] as const),
  ordersRoot: ['admin', 'orders'] as const,
  orders: (params?: AdminOrderListParams) =>
    params === undefined
      ? (['admin', 'orders'] as const)
      : (['admin', 'orders', params] as const),
  sellerAppsRoot: ['admin', 'seller-applications'] as const,
  sellerApps: (params?: AdminSellerApplicationListParams) =>
    params === undefined
      ? (['admin', 'seller-applications'] as const)
      : (['admin', 'seller-applications', params] as const),
};

export function useAdminCategories(params?: CategoryListParams) {
  return useQuery<CategoryPage, Error>({
    queryKey: ADMIN_QUERY_KEYS.categories(params),
    queryFn: () =>
      productApi.getCategories({
        page: params?.page ?? 1,
        pageSize: params?.pageSize ?? 50,
        search: params?.search,
      }),
    staleTime: 1000 * 30,
  });
}

export function useCreateCategory() {
  const queryClient = useQueryClient();
  return useMutation<Category, Error, CreateCategoryPayload>({
    mutationFn: (payload) => adminApi.createCategory(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] });
      void queryClient.invalidateQueries({ queryKey: ['categories'] });
    },
  });
}

export function useUpdateCategory() {
  const queryClient = useQueryClient();
  return useMutation<
    Category,
    Error,
    { id: string; payload: UpdateCategoryPayload }
  >({
    mutationFn: ({ id, payload }) => adminApi.updateCategory(id, payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] });
      void queryClient.invalidateQueries({ queryKey: ['categories'] });
    },
  });
}

export function useDeleteCategory() {
  const queryClient = useQueryClient();
  return useMutation<DeleteCategoryResponse, Error, string>({
    mutationFn: (id) => adminApi.deleteCategory(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'categories'] });
      void queryClient.invalidateQueries({ queryKey: ['categories'] });
    },
  });
}

export function useAdminCodPayments(params?: AdminCodListParams) {
  return useQuery<CodPaymentPage, Error>({
    queryKey: ADMIN_QUERY_KEYS.codPayments(params),
    queryFn: () => adminApi.getCodPayments(params),
    placeholderData: keepPreviousData,
    staleTime: 1000 * 10,
  });
}

export function useAdminConfirmCod() {
  const queryClient = useQueryClient();
  return useMutation<Payment, Error, string>({
    mutationFn: (paymentId) => paymentApi.confirmCod(paymentId),
    onSuccess: (updatedPayment) => {
      void queryClient.invalidateQueries({
        queryKey: ADMIN_QUERY_KEYS.codPaymentsRoot,
      });
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
      void queryClient.invalidateQueries({
        queryKey: ['orders', 'detail', updatedPayment.orderId],
      });
      void queryClient.invalidateQueries({
        queryKey: ['payments', 'order', updatedPayment.orderId],
      });
    },
  });
}

export function useAdminUsers(params?: AdminUserListParams) {
  return useQuery<AdminUserPage, Error>({
    queryKey: ADMIN_QUERY_KEYS.users(params),
    queryFn: () => adminApi.getUsers(params),
    placeholderData: keepPreviousData,
    staleTime: 1000 * 15,
  });
}

export function useUpdateUserRole() {
  const queryClient = useQueryClient();
  return useMutation<User, Error, { userId: string; role: UserRole }>({
    mutationFn: ({ userId, role }) => adminApi.updateUserRole(userId, role),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ADMIN_QUERY_KEYS.usersRoot,
      });
    },
  });
}

export function useUpdateUserStatus() {
  const queryClient = useQueryClient();
  return useMutation<AdminUser, Error, { userId: string; isActive: boolean }>({
    mutationFn: ({ userId, isActive }) =>
      adminApi.updateUserStatus(userId, isActive),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ADMIN_QUERY_KEYS.usersRoot,
      });
    },
  });
}

export function useAdminOrders(params?: AdminOrderListParams) {
  return useQuery<OrderPage, Error>({
    queryKey: ADMIN_QUERY_KEYS.orders(params),
    queryFn: () => adminApi.getAdminOrders(params),
    placeholderData: keepPreviousData,
    staleTime: 1000 * 10,
  });
}

export function useAdminDeliverOrder() {
  const queryClient = useQueryClient();
  return useMutation<Order, Error, { orderId: string; deliveryNote?: string }>({
    mutationFn: ({ orderId, deliveryNote }) =>
      adminApi.deliverAdminOrder(orderId, deliveryNote),
    onSuccess: (updatedOrder) => {
      void queryClient.invalidateQueries({
        queryKey: ADMIN_QUERY_KEYS.ordersRoot,
      });
      void queryClient.invalidateQueries({
        queryKey: ADMIN_QUERY_KEYS.codPaymentsRoot,
      });
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
      void queryClient.invalidateQueries({
        queryKey: ['orders', 'detail', updatedOrder.id],
      });
      void queryClient.invalidateQueries({
        queryKey: ['payments', 'order', updatedOrder.id],
      });
    },
  });
}

export function useAdminCancelDefaultOrder() {
  const queryClient = useQueryClient();
  return useMutation<Order, Error, { orderId: string; reason: string }>({
    mutationFn: ({ orderId, reason }) =>
      adminApi.cancelDefaultAdminOrder(orderId, reason),
    onSuccess: (updatedOrder) => {
      void queryClient.invalidateQueries({
        queryKey: ADMIN_QUERY_KEYS.ordersRoot,
      });
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
      void queryClient.invalidateQueries({
        queryKey: ['orders', 'detail', updatedOrder.id],
      });
      void queryClient.invalidateQueries({ queryKey: ['products'] });
      void queryClient.invalidateQueries({ queryKey: ['deposits'] });
    },
  });
}

export function useAdminSellerApplications(
  params?: AdminSellerApplicationListParams
) {
  return useQuery<SellerApplicationPage, Error>({
    queryKey: ADMIN_QUERY_KEYS.sellerApps(params),
    queryFn: () => adminApi.getAdminSellerApplications(params),
    placeholderData: keepPreviousData,
    staleTime: 1000 * 10,
  });
}

export function useReviewSellerApplication() {
  const queryClient = useQueryClient();
  return useMutation<
    SellerApplication,
    Error,
    { applicationId: string; input: ReviewSellerApplicationInput }
  >({
    mutationFn: ({ applicationId, input }) =>
      adminApi.reviewSellerApplication(applicationId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ADMIN_QUERY_KEYS.sellerAppsRoot,
      });
      void queryClient.invalidateQueries({
        queryKey: ADMIN_QUERY_KEYS.usersRoot,
      });
    },
  });
}
