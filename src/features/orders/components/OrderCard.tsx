import React from 'react';
import { Link } from 'react-router-dom';
import type { Order } from '@/contracts/api.generated';
import { AppImage } from '@/components/common';
import { formatLocalTime } from '@/lib/time';
import { isPositiveVnd } from '@/lib/money';
import { formatOrderAmount } from '../utils/orderHelpers';
import { OrderStatusBadge } from './OrderStatusBadge';
import { OrderRoleTag } from './OrderRoleTag';
import { ArrowRight, Calendar } from 'lucide-react';

export interface OrderCardProps {
  order: Order;
  currentUserId?: string | null;
}

export const OrderCard: React.FC<OrderCardProps> = ({ order, currentUserId }) => {
  const createdAt = order.createdAt;

  return (
    <Link
      to={`/orders/${order.id}`}
      className="group block bg-surface border border-hairline rounded-2xl shadow-xs p-5 hover:border-primary/40 hover:shadow-md transition-all"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Left: Thumbnail + Info */}
        <div className="flex items-start sm:items-center gap-4 min-w-0">
          <AppImage
            src={order.productThumbnail}
            alt={order.productTitle ?? 'Sản phẩm đấu giá'}
            containerClassName="w-20 h-16 rounded-xl border border-hairline bg-surface-low shrink-0"
            className="group-hover:scale-[1.03] transition-transform duration-200"
          />

          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <OrderRoleTag order={order} currentUserId={currentUserId} />
              <OrderStatusBadge status={order.status} size="sm" />
            </div>

            <h2 className="text-base font-bold text-ink truncate group-hover:text-primary transition-colors">
              {order.productTitle ?? 'Sản phẩm đấu giá'}
            </h2>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
              <span className="num">
                Mã đơn: #{order.id.slice(0, 8)}
              </span>
              {createdAt && (
                <span className="inline-flex items-center gap-1 num">
                  <Calendar className="h-3.5 w-3.5 stroke-[1.5]" />
                  {formatLocalTime(createdAt)}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right: Amount + Action */}
        <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 pt-2.5 sm:pt-0 border-t sm:border-t-0 border-hairline shrink-0">
          <div className="text-left sm:text-right">
            <span className="block text-xs font-medium text-muted">
              {isPositiveVnd(order.depositAmount ?? '')
                ? 'Còn cần thanh toán'
                : 'Tổng thanh toán'}
            </span>
            <span className="num text-lg sm:text-xl font-extrabold text-primary">
              {formatOrderAmount(order.payableAmount ?? order.totalAmount)}
            </span>
            {isPositiveVnd(order.depositAmount ?? '') && (
              <span className="block num text-[11px] text-emerald-strong font-medium">
                Đã trừ cọc: {formatOrderAmount(order.depositAmount)}
              </span>
            )}
          </div>

          <span className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-primary group-hover:underline">
            Chi tiết
            <ArrowRight className="h-4 w-4 group-hover:translate-x-0.5 transition-transform stroke-[1.75]" />
          </span>
        </div>
      </div>
    </Link>
  );
};
