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
        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary-container text-on-primary-container border border-primary/20 whitespace-nowrap ${className}`}
      >
        <ShoppingBag className="h-3.5 w-3.5 stroke-[1.75]" />
        Đơn mua
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-surface-container text-ink border border-hairline whitespace-nowrap ${className}`}
    >
      <Store className="h-3.5 w-3.5 stroke-[1.75]" />
      Đơn bán
    </span>
  );
};
