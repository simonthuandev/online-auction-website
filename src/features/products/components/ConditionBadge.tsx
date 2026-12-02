import React from 'react';
import type { ProductCondition } from '@/contracts/api.generated';
import { StatusBadge as CommonStatusBadge } from '@/components/common';

export interface ConditionBadgeProps {
  condition: ProductCondition | string;
  className?: string;
  size?: 'sm' | 'md';
}

export const ConditionBadge: React.FC<ConditionBadgeProps> = ({
  condition,
  className = '',
  size = 'md',
}) => {
  return (
    <CommonStatusBadge
      domain="condition"
      status={condition}
      size={size}
      className={className}
    />
  );
};
