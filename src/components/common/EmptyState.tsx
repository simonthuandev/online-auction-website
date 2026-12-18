import React from 'react';
import { PackageOpen } from 'lucide-react';

export interface EmptyStateProps {
  title?: string;
  description?: string;
  icon?: React.ReactNode;
  actionText?: string;
  onAction?: () => void;
  action?: React.ReactNode;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title = 'Không có dữ liệu',
  description = 'Hiện tại chưa có dữ liệu nào phù hợp với yêu cầu.',
  icon,
  actionText,
  onAction,
  action,
  className = '',
}) => {
  return (
    <div
      className={`flex flex-col items-center justify-center p-8 sm:p-12 text-center bg-surface border border-hairline rounded-xl shadow-xs ${className}`}
      role="status"
    >
      <div className="p-3.5 mb-3.5 bg-surface-low border border-hairline text-primary rounded-xl">
        {icon ?? <PackageOpen className="h-7 w-7 stroke-[1.5]" />}
      </div>
      <h3 className="text-lg font-bold text-ink">{title}</h3>
      {description && (
        <p className="mt-1.5 text-sm text-muted max-w-md leading-relaxed">
          {description}
        </p>
      )}
      {action ? (
        <div className="mt-5">{action}</div>
      ) : (
        actionText &&
        onAction && (
          <button
            type="button"
            onClick={onAction}
            className="mt-5 inline-flex items-center gap-2 h-11 px-5 bg-primary hover:bg-primary-hover text-white text-sm font-semibold rounded-lg transition-colors"
          >
            {actionText}
          </button>
        )
      )}
    </div>
  );
};

