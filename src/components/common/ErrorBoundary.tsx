import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { isRouteErrorResponse, Link, useRouteError } from 'react-router-dom';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';

export interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

interface ErrorFallbackCardProps {
  title: string;
  description: string;
  onReload: () => void;
}

const ErrorFallbackCard: React.FC<ErrorFallbackCardProps> = ({
  title,
  description,
  onReload,
}) => (
  <div className="min-h-[60vh] flex items-center justify-center p-6 bg-canvas">
    <div
      className="w-full max-w-md bg-surface border border-hairline rounded-2xl shadow-sm p-8 text-center"
      role="alert"
    >
      <div className="w-12 h-12 mx-auto mb-4 rounded-xl bg-danger-soft border border-danger-border text-danger-strong flex items-center justify-center">
        <AlertTriangle className="w-6 h-6 stroke-[1.5]" />
      </div>
      <h1 className="text-xl font-bold tracking-[-0.02em] text-ink">{title}</h1>
      <p className="mt-2 text-sm text-muted leading-relaxed">{description}</p>
      <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
        <button
          type="button"
          onClick={onReload}
          className="w-full sm:w-auto h-11 px-5 rounded-lg bg-primary hover:bg-primary-hover text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
        >
          <RotateCcw className="w-4 h-4 stroke-[1.5]" />
          <span>Tải lại trang</span>
        </button>
        <a
          href="/"
          className="w-full sm:w-auto h-11 px-5 rounded-lg bg-surface border border-outline hover:border-primary text-ink text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
        >
          <Home className="w-4 h-4 stroke-[1.5]" />
          <span>Về trang chủ</span>
        </a>
      </div>
    </div>
  </div>
);

/**
 * Class-based ErrorBoundary protecting routes and UI subtrees from runtime crashes.
 */
export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    error: null,
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('ErrorBoundary caught render error:', error, errorInfo);
  }

  private handleReload = (): void => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  render(): ReactNode {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <ErrorFallbackCard
          title="Đã xảy ra sự cố hiển thị"
          description="Trang hiện gặp lỗi ngoài dự kiến. Vui lòng tải lại trang hoặc quay về trang chủ."
          onReload={this.handleReload}
        />
      );
    }

    return this.props.children;
  }
}

/**
 * Router-level fallback for React Router errorElement.
 */
export const RouteErrorFallback: React.FC = () => {
  const routeError = useRouteError();
  let title = 'Không thể hiển thị trang';
  let description =
    'Đã xảy ra lỗi khi điều hướng hoặc tải dữ liệu. Vui lòng thử tải lại trang.';

  if (isRouteErrorResponse(routeError)) {
    title = `Lỗi ${routeError.status}`;
    description =
      routeError.status === 404
        ? 'Đường dẫn bạn truy cập không tồn tại hoặc đã thay đổi.'
        : routeError.statusText || description;
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-canvas">
      <div
        className="w-full max-w-md bg-surface border border-hairline rounded-2xl shadow-sm p-8 text-center"
        role="alert"
      >
        <div className="w-12 h-12 mx-auto mb-4 rounded-xl bg-danger-soft border border-danger-border text-danger-strong flex items-center justify-center">
          <AlertTriangle className="w-6 h-6 stroke-[1.5]" />
        </div>
        <h1 className="text-xl font-bold tracking-[-0.02em] text-ink">{title}</h1>
        <p className="mt-2 text-sm text-muted leading-relaxed">{description}</p>
        <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="w-full sm:w-auto h-11 px-5 rounded-lg bg-primary hover:bg-primary-hover text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors"
          >
            <RotateCcw className="w-4 h-4 stroke-[1.5]" />
            <span>Tải lại trang</span>
          </button>
          <Link
            to="/"
            className="w-full sm:w-auto h-11 px-5 rounded-lg bg-surface border border-outline hover:border-primary text-ink text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Home className="w-4 h-4 stroke-[1.5]" />
            <span>Về trang chủ</span>
          </Link>
        </div>
      </div>
    </div>
  );
};
