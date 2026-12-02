import React from 'react';
import type { AuctionStatus } from '@/contracts/api.generated';
import { StatusBadge } from '@/components/common';

export interface AuctionStatusBadgeProps {
  status?: AuctionStatus;
  size?: 'sm' | 'md';
  className?: string;
}

export const AuctionStatusBadge: React.FC<AuctionStatusBadgeProps> = ({
  status,
  size = 'md',
  className = '',
}) => {
  return (
    <StatusBadge
      domain="auction"
      status={status}
      size={size}
      showDot
      className={className}
    />
  );
};
