import React from 'react';
import type { Order } from '@/contracts/api.generated';
import { getOrderRole } from '../utils/orderHelpers';
import { ShoppingBag, Store } from 'lucide-react';

export interface OrderRoleTagProps {
  order: Pick<Order, 'buyerId' | 'sellerId'>;
  currentUserId?: string | null;
  className?: string;
}

export const OrderRoleTag: React.FC<OrderRoleTagProps> = ({
  order,
  currentUserId,
  className = '',
}) => {
  const role = getOrderRole(order, currentUserId);

  if (!role) return null;

  if (role === 'BUYER') {
    return (
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-ink text-white border border-ink whitespace-nowrap ${className}`}
      >
        <ShoppingBag className="h-3 w-3 stroke-[1.5]" />
        Đơn mua
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-stone text-ink border border-hairline whitespace-nowrap ${className}`}
    >
      <Store className="h-3 w-3 stroke-[1.5]" />
      Đơn bán
    </span>
  );
};
