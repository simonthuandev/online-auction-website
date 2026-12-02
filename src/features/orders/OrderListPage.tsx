import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import type { Order } from '@/contracts/api.generated';
import { useAppSelector } from '@/store';
import { formatLocalTime } from '@/lib/time';
import {
  AppImage,
  EmptyState,
  ErrorState,
  Skeleton,
  SkeletonTableRow,
} from '@/components/common';
import { OrderStatusBadge } from './components/OrderStatusBadge';
import { OrderRoleTag } from './components/OrderRoleTag';
import { useOrders } from './hooks/useOrders';
import {
  ORDER_STATUSES,
  ORDER_STATUS_CONFIG,
  buildOrderSearchParams,
  formatOrderAmount,
  getOrderRole,
  parseOrderFilters,
  type ValidOrderStatus,
} from './utils/orderHelpers';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  RefreshCw,
} from 'lucide-react';

type RoleFilter = 'ALL' | 'BUYER' | 'SELLER';

const ROLE_FILTER_OPTIONS: Array<{ value: RoleFilter; label: string }> = [
  { value: 'ALL', label: 'Tất cả vai trò' },
  { value: 'BUYER', label: 'Đơn mua' },
  { value: 'SELLER', label: 'Đơn bán' },
];

export const OrderListPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAppSelector((state) => state.auth);
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('ALL');

  const filters = parseOrderFilters(searchParams);

  const {
    data: orderPage,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useOrders(filters);

  const orders = orderPage?.items ?? [];
  const total = orderPage?.total ?? 0;
  const pageSize = orderPage?.pageSize ?? filters.pageSize;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const filteredOrders =
    roleFilter === 'ALL'
      ? orders
      : orders.filter((order) => getOrderRole(order, user?.id) === roleFilter);

  const handleStatusChange = (nextStatus?: ValidOrderStatus) => {
    const nextParams = buildOrderSearchParams({
      page: 1,
      pageSize: filters.pageSize,
      status: nextStatus,
    });
    setSearchParams(nextParams);
  };

  const handlePageChange = (nextPage: number) => {
    if (nextPage < 1 || nextPage > totalPages) return;
    const nextParams = buildOrderSearchParams({
      ...filters,
      page: nextPage,
    });
    setSearchParams(nextParams);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCopyOrderId = async (orderId: string) => {
    try {
      await navigator.clipboard.writeText(orderId);
      toast.success('Đã sao chép mã đơn hàng.');
    } catch {
      toast.error('Không thể sao chép mã đơn hàng.');
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-5">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-[-0.02em] text-ink">
            Quản lý đơn hàng
          </h1>
          <p className="text-xs sm:text-sm text-muted">
            Theo dõi các đơn mua thắng đấu giá và đơn bán sản phẩm của bạn
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          className="inline-flex items-center gap-2 h-9 px-3.5 rounded-lg border border-hairline bg-surface text-xs font-medium text-ink hover:border-ink disabled:opacity-60 transition-colors"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 stroke-[1.5] ${isFetching ? 'animate-spin' : ''}`}
          />
          Làm mới
        </button>
      </div>

      {/* Filter Bar: Status Tabs + Client-side Role Pills */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="tablist"
          aria-label="Lọc đơn hàng theo trạng thái"
        >
          <button
            type="button"
            role="tab"
            aria-selected={!filters.status}
            onClick={() => handleStatusChange(undefined)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              !filters.status
                ? 'bg-ink text-white border-ink'
                : 'bg-surface text-muted border-hairline hover:border-ink hover:text-ink'
            }`}
          >
            Tất cả
          </button>

          {ORDER_STATUSES.map((status) => {
            const meta = ORDER_STATUS_CONFIG[status];
            const isSelected = filters.status === status;
            return (
              <button
                key={status}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => handleStatusChange(status)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  isSelected
                    ? 'bg-ink text-white border-ink'
                    : 'bg-surface text-muted border-hairline hover:border-ink hover:text-ink'
                }`}
              >
                {meta.label}
              </button>
            );
          })}
        </div>

        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Lọc theo vai trò"
        >
          {ROLE_FILTER_OPTIONS.map((option) => {
            const active = roleFilter === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setRoleFilter(option.value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  active
                    ? 'bg-stone text-ink border-ink font-semibold'
                    : 'bg-surface text-muted border-hairline hover:border-ink hover:text-ink'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. Loading State */}
      {isLoading && (
        <div className="bg-surface border border-hairline rounded-lg overflow-hidden">
          <div className="hidden md:block">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-stone border-b border-hairline text-xs font-semibold text-muted">
                  <th className="py-3 px-4">Sản phẩm & Mã đơn</th>
                  <th className="py-3 px-4">Vai trò</th>
                  <th className="py-3 px-4 text-right">Tổng thanh toán</th>
                  <th className="py-3 px-4">Trạng thái</th>
                  <th className="py-3 px-4 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: 4 }).map((_, index) => (
                  <SkeletonTableRow key={index} columns={5} />
                ))}
              </tbody>
            </table>
          </div>
          <div className="md:hidden divide-y divide-hairline">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="p-4 flex items-center gap-3">
                <Skeleton className="w-16 h-12 rounded shrink-0" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3.5 w-1/2" />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. Error State */}
      {!isLoading && isError && (
        <ErrorState
          title="Không thể tải danh sách đơn hàng"
          error={error}
          onRetry={() => void refetch()}
        />
      )}

      {/* 3. Empty State (API returned 0 orders) */}
      {!isLoading && !isError && orders.length === 0 && (
        <EmptyState
          title={
            filters.status
              ? `Không có đơn hàng nào ở trạng thái "${ORDER_STATUS_CONFIG[filters.status].label}"`
              : 'Bạn chưa có đơn hàng nào'
          }
          description="Khi bạn thắng phiên đấu giá hoặc có sản phẩm được bán thành công, đơn hàng sẽ hiển thị tại đây."
          actionText={filters.status ? 'Xem tất cả đơn hàng' : 'Khám phá sản phẩm'}
          onAction={() => {
            if (filters.status) {
              handleStatusChange(undefined);
            } else {
              navigate('/products');
            }
          }}
        />
      )}

      {/* 4. Empty Filtered State (role pill excluded all items on current page) */}
      {!isLoading && !isError && orders.length > 0 && filteredOrders.length === 0 && (
        <EmptyState
          title="Không có đơn hàng phù hợp với vai trò đã chọn"
          description="Không tìm thấy đơn mua hoặc đơn bán phù hợp trên trang hiện tại."
          actionText="Xem tất cả vai trò"
          onAction={() => setRoleFilter('ALL')}
        />
      )}

      {/* 5. Success State: Single Flat Hairline Surface */}
      {!isLoading && !isError && filteredOrders.length > 0 && (
        <div className="space-y-4">
          <div
            className={`bg-surface border border-hairline rounded-lg overflow-hidden transition-opacity ${
              isFetching ? 'opacity-65' : 'opacity-100'
            }`}
          >
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-stone border-b border-hairline text-xs font-semibold text-muted">
                    <th className="py-3 px-4">Sản phẩm & Mã đơn</th>
                    <th className="py-3 px-4">Vai trò</th>
                    <th className="py-3 px-4 text-right">Tổng thanh toán</th>
                    <th className="py-3 px-4">Trạng thái</th>
                    <th className="py-3 px-4 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {filteredOrders.map((order) => {
                    const role = getOrderRole(order, user?.id);
                    const createdAt = (order as Order & { createdAt?: string })
                      .createdAt;
                    const needsBuyerPayment =
                      role === 'BUYER' && order.status === 'PENDING_PAYMENT';

                    return (
                      <tr
                        key={order.id}
                        className="hover:bg-canvas/60 transition-colors"
                      >
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3 min-w-0">
                            <AppImage
                              src={order.productThumbnail}
                              alt={order.productTitle ?? 'Sản phẩm đấu giá'}
                              containerClassName="w-16 h-12 rounded border border-hairline shrink-0"
                            />
                            <div className="min-w-0 space-y-1">
                              <Link
                                to={`/orders/${order.id}`}
                                className="block text-sm font-semibold text-ink hover:text-vermilion truncate max-w-[320px] transition-colors"
                              >
                                {order.productTitle ?? 'Sản phẩm đấu giá'}
                              </Link>
                              <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                                <span className="num text-[11px]">
                                  #{order.id.slice(0, 8)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => void handleCopyOrderId(order.id)}
                                  title="Sao chép đầy đủ mã đơn hàng"
                                  aria-label={`Sao chép mã đơn hàng ${order.id}`}
                                  className="inline-flex items-center gap-1 text-[11px] text-muted hover:text-ink transition-colors"
                                >
                                  <Copy className="h-3 w-3 stroke-[1.5]" />
                                </button>
                                {createdAt && (
                                  <span className="num text-[11px]">
                                    • {formatLocalTime(createdAt)}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <OrderRoleTag order={order} currentUserId={user?.id} />
                        </td>

                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <span className="num text-sm font-bold text-ink">
                            {formatOrderAmount(order.totalAmount)}
                          </span>
                        </td>

                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <OrderStatusBadge status={order.status} size="sm" />
                        </td>

                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          {needsBuyerPayment ? (
                            <Link
                              to={`/orders/${order.id}`}
                              className="inline-flex items-center justify-center px-3 py-1.5 rounded-lg bg-vermilion hover:bg-vermilion/90 text-white text-xs font-semibold whitespace-nowrap transition-colors"
                            >
                              Thanh toán COD
                            </Link>
                          ) : (
                            <Link
                              to={`/orders/${order.id}`}
                              className="inline-flex items-center justify-center px-3 py-1.5 rounded-lg border border-hairline bg-surface hover:border-ink text-ink text-xs font-medium whitespace-nowrap transition-colors"
                            >
                              Xem chi tiết
                            </Link>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Hairline List */}
            <div className="md:hidden divide-y divide-hairline">
              {filteredOrders.map((order) => {
                const role = getOrderRole(order, user?.id);
                const createdAt = (order as Order & { createdAt?: string })
                  .createdAt;
                const needsBuyerPayment =
                  role === 'BUYER' && order.status === 'PENDING_PAYMENT';

                return (
                  <div key={order.id} className="p-4 space-y-3">
                    <div className="flex items-start gap-3">
                      <AppImage
                        src={order.productThumbnail}
                        alt={order.productTitle ?? 'Sản phẩm đấu giá'}
                        containerClassName="w-16 h-12 rounded border border-hairline shrink-0"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <OrderRoleTag order={order} currentUserId={user?.id} />
                          <OrderStatusBadge status={order.status} size="sm" />
                        </div>
                        <Link
                          to={`/orders/${order.id}`}
                          className="block text-sm font-semibold text-ink hover:text-vermilion truncate"
                        >
                          {order.productTitle ?? 'Sản phẩm đấu giá'}
                        </Link>
                        <div className="flex items-center gap-2 text-[11px] text-muted">
                          <span className="num">#{order.id.slice(0, 8)}</span>
                          <button
                            type="button"
                            onClick={() => void handleCopyOrderId(order.id)}
                            aria-label={`Sao chép mã đơn hàng ${order.id}`}
                            className="hover:text-ink transition-colors"
                          >
                            <Copy className="h-3 w-3 stroke-[1.5]" />
                          </button>
                          {createdAt && (
                            <span className="num">
                              • {formatLocalTime(createdAt)}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-1">
                      <div>
                        <span className="block text-[11px] text-muted">
                          Tổng thanh toán
                        </span>
                        <span className="num text-sm font-bold text-ink">
                          {formatOrderAmount(order.totalAmount)}
                        </span>
                      </div>

                      {needsBuyerPayment ? (
                        <Link
                          to={`/orders/${order.id}`}
                          className="inline-flex items-center justify-center px-3 py-1.5 rounded-lg bg-vermilion hover:bg-vermilion/90 text-white text-xs font-semibold whitespace-nowrap transition-colors"
                        >
                          Thanh toán COD
                        </Link>
                      ) : (
                        <Link
                          to={`/orders/${order.id}`}
                          className="inline-flex items-center justify-center px-3 py-1.5 rounded-lg border border-hairline bg-surface hover:border-ink text-ink text-xs font-medium whitespace-nowrap transition-colors"
                        >
                          Xem chi tiết
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <p className="text-xs text-muted">
                Trang{' '}
                <span className="num font-semibold text-ink">{filters.page}</span>{' '}
                / <span className="num font-semibold text-ink">{totalPages}</span>{' '}
                (<span className="num">{total}</span> đơn hàng)
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handlePageChange(filters.page - 1)}
                  disabled={filters.page <= 1}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-hairline bg-surface text-xs font-medium text-ink hover:border-ink disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft className="h-4 w-4 stroke-[1.5]" />
                  Trước
                </button>
                <button
                  type="button"
                  onClick={() => handlePageChange(filters.page + 1)}
                  disabled={filters.page >= totalPages}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-hairline bg-surface text-xs font-medium text-ink hover:border-ink disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Sau
                  <ChevronRight className="h-4 w-4 stroke-[1.5]" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
