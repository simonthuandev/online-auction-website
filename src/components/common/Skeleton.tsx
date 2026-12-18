import React from 'react';

export interface SkeletonProps {
  className?: string;
}

/**
 * Flat warm-stone skeleton loader per DESIGN.md section 9.
 */
export const Skeleton: React.FC<SkeletonProps> = ({ className = '' }) => (
  <div
    className={`bg-surface-container animate-pulse rounded ${className}`}
    aria-hidden="true"
  />
);

export const SkeletonCard: React.FC<{ className?: string }> = ({
  className = '',
}) => (
  <div
    className={`bg-surface border border-hairline rounded-xl overflow-hidden shadow-xs ${className}`}
    aria-hidden="true"
  >
    <Skeleton className="aspect-[4/3] w-full rounded-none border-b border-hairline" />
    <div className="p-4 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <Skeleton className="h-3.5 w-16" />
        <Skeleton className="h-3.5 w-20" />
      </div>
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-3/4" />
      <div className="pt-3 border-t border-hairline space-y-2.5">
        <div className="flex items-baseline justify-between">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-5 w-28" />
        </div>
        <Skeleton className="h-10 w-full rounded-lg" />
      </div>
    </div>
  </div>
);

export const SkeletonTableRow: React.FC<{
  columns?: number;
  className?: string;
}> = ({ columns = 4, className = '' }) => (
  <tr className={`border-b border-hairline ${className}`} aria-hidden="true">
    {Array.from({ length: columns }).map((_, index) => (
      <td key={index} className="py-3.5 px-4">
        <Skeleton className="h-4 w-full max-w-[160px]" />
      </td>
    ))}
  </tr>
);
