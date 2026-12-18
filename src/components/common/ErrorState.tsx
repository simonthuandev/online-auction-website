import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { ApiError } from '@/api/client';

export interface ErrorStateProps {
  title?: string;
  message?: string;
  error?: unknown;
  onRetry?: () => void;
  retryLabel?: string;
  compact?: boolean;
  className?: string;
}

const DEFAULT_ERROR_MESSAGE =
  'Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng hoặc thử lại sau.';

function resolveFriendlyErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return error.message || DEFAULT_ERROR_MESSAGE;
  }
  if (error instanceof Error && error.message) {
    const lower = error.message.toLowerCase();
    if (lower.includes('network') || lower.includes('econnrefused')) {
      return DEFAULT_ERROR_MESSAGE;
    }
    return error.message;
  }
  return DEFAULT_ERROR_MESSAGE;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Đã xảy ra lỗi khi tải dữ liệu',
  message,
  error,
  onRetry,
  retryLabel = 'Thử lại',
  compact = false,
  className = '',
}) => {
  const displayMessage = message ?? resolveFriendlyErrorMessage(error);

  if (compact) {
    return (
      <div
        className={`p-5 text-center space-y-3 bg-surface ${className}`}
        role="alert"
      >
        <AlertCircle className="h-5 w-5 text-danger-strong mx-auto stroke-[1.5]" />
        <p className="text-xs sm:text-sm text-muted leading-relaxed">
          {displayMessage}
        </p>
        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-outline bg-surface hover:border-primary text-xs sm:text-sm font-semibold text-ink transition-colors"
          >
            <RefreshCw className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>{retryLabel}</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      className={`flex flex-col items-center justify-center p-8 sm:p-12 text-center bg-surface border border-hairline rounded-xl shadow-xs ${className}`}
      role="alert"
    >
      <div className="p-3.5 mb-3.5 bg-danger-soft border border-danger-border text-danger-strong rounded-xl">
        <AlertCircle className="h-6 w-6 stroke-[1.5]" />
      </div>
      <h3 className="text-lg font-bold text-ink">{title}</h3>
      <p className="mt-1.5 text-sm text-muted max-w-md leading-relaxed">
        {displayMessage}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 inline-flex items-center gap-2 h-11 px-5 bg-primary hover:bg-primary-hover text-white text-sm font-semibold rounded-lg transition-colors"
        >
          <RefreshCw className="h-4 w-4 stroke-[1.5]" />
          <span>{retryLabel}</span>
        </button>
      )}
    </div>
  );
};
