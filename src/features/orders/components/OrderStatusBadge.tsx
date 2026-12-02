import React from 'react';
import type { OrderStatus } from '@/contracts/api.generated';
import { StatusBadge } from '@/components/common';

export interface OrderStatusBadgeProps {
  status?: OrderStatus | string;
  size?: 'sm' | 'md';
  className?: string;
}

export const OrderStatusBadge: React.FC<OrderStatusBadgeProps> = ({
  status,
  size = 'md',
  className = '',
}) => (
  <StatusBadge
    domain="order"
    status={status}
    size={size}
    showDot
    className={className}
  />
);
