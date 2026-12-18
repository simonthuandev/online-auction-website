import React from 'react';
import { getStatusMeta, type StatusDomain } from './statusMaps';

export interface StatusBadgeProps {
  domain: StatusDomain;
  status?: string | null;
  size?: 'sm' | 'md';
  showDot?: boolean;
  className?: string;
}

/**
 * Renders a localized Vietnamese status badge styled with DESIGN.md semantic tokens.
 * Never outputs raw backend enum codes.
 */
export const StatusBadge: React.FC<StatusBadgeProps> = ({
  domain,
  status,
  size = 'sm',
  showDot = false,
  className = '',
}) => {
  const meta = getStatusMeta(domain, status);
  const sizeClass =
    size === 'md' ? 'px-3 py-1 text-xs sm:text-sm' : 'px-2.5 py-0.5 text-xs';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border font-semibold whitespace-nowrap ${sizeClass} ${meta.badgeClass} ${className}`}
    >
      {showDot && meta.dotClass && (
        <span
          className={`w-1.5 h-1.5 rounded-full shrink-0 ${meta.dotClass}`}
          aria-hidden="true"
        />
      )}
      <span>{meta.label}</span>
    </span>
  );
};
