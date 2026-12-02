import React from 'react';
import { Link } from 'react-router-dom';
import type { Order } from '@/contracts/api.generated';
import { AppImage } from '@/components/common';
import { formatLocalTime } from '@/lib/time';
import { formatOrderAmount } from '../utils/orderHelpers';
import { OrderStatusBadge } from './OrderStatusBadge';
import { OrderRoleTag } from './OrderRoleTag';
import { ArrowRight, Calendar } from 'lucide-react';

export interface OrderCardProps {
  order: Order;
  currentUserId?: string | null;
}

export const OrderCard: React.FC<OrderCardProps> = ({ order, currentUserId }) => {
  // Defensive optional read: createdAt is not in OpenAPI Order schema,
  // display only if BE includes it in runtime payload.
  const createdAt = (order as Order & { createdAt?: string }).createdAt;

  return (
    <Link
      to={`/orders/${order.id}`}
      className="group block bg-surface border border-hairline rounded-lg p-4 sm:p-5 hover:border-ink/40 transition-colors"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Left: Thumbnail + Info */}
        <div className="flex items-start sm:items-center gap-4 min-w-0">
          <AppImage
            src={order.productThumbnail}
            alt={order.productTitle ?? 'Sản phẩm đấu giá'}
            containerClassName="w-20 h-16 rounded-md border border-hairline shrink-0"
            className="group-hover:scale-[1.03] transition-transform duration-200"
          />

          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <OrderRoleTag order={order} currentUserId={currentUserId} />
              <OrderStatusBadge status={order.status} size="sm" />
            </div>

            <h2 className="text-sm sm:text-base font-semibold text-ink truncate group-hover:text-vermilion transition-colors">
              {order.productTitle ?? 'Sản phẩm đấu giá'}
            </h2>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
              <span className="num text-[11px]">
                Mã đơn: #{order.id.slice(0, 8)}
              </span>
              {createdAt && (
                <span className="inline-flex items-center gap-1 num text-[11px]">
                  <Calendar className="h-3 w-3 stroke-[1.5]" />
                  {formatLocalTime(createdAt)}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right: Amount + Action */}
        <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 pt-2.5 sm:pt-0 border-t sm:border-t-0 border-hairline shrink-0">
          <div className="text-left sm:text-right">
            <span className="block text-[11px] font-medium text-muted">
              Tổng thanh toán
            </span>
            <span className="num text-base sm:text-lg font-bold text-ink">
              {formatOrderAmount(order.totalAmount)}
            </span>
          </div>

          <span className="inline-flex items-center gap-1 text-xs font-medium text-muted group-hover:text-vermilion transition-colors">
            Chi tiết
            <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform stroke-[1.5]" />
          </span>
        </div>
      </div>
    </Link>
  );
};
