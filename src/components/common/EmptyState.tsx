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
      className={`flex flex-col items-center justify-center p-8 sm:p-12 text-center bg-surface border border-hairline rounded-lg ${className}`}
      role="status"
    >
      <div className="p-3 mb-3 bg-stone border border-hairline text-muted rounded-lg">
        {icon ?? <PackageOpen className="h-7 w-7 stroke-[1.5]" />}
      </div>
      <h3 className="text-base font-semibold text-ink">{title}</h3>
      {description && (
        <p className="mt-1 text-xs sm:text-sm text-muted max-w-sm leading-relaxed">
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
            className="mt-5 inline-flex items-center gap-2 h-9 px-4 bg-ink text-white text-xs sm:text-sm font-semibold rounded-lg hover:bg-ink/90 transition-colors"
          >
            {actionText}
          </button>
        )
      )}
    </div>
  );
};

