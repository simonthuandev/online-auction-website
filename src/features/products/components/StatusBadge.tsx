import React from 'react';
import type { ProductStatus } from '@/contracts/api.generated';
import { StatusBadge as CommonStatusBadge } from '@/components/common';

export interface StatusBadgeProps {
  status: ProductStatus | string;
  className?: string;
  size?: 'sm' | 'md';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  className = '',
  size = 'md',
}) => {
  return (
    <CommonStatusBadge
      domain="product"
      status={status}
      size={size}
      showDot
      className={className}
    />
  );
};
