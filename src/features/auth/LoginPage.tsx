import React, { useState } from 'react';
import { Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { useLogin } from './hooks/useAuth';
import { useAppSelector } from '@/store';
import { getSafeRedirectUrl } from '@/lib/redirect';
import { ApiError } from '@/api/client';
import {
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  ShieldAlert,
} from 'lucide-react';
import type { LoginInput } from '@/api/auth.api';

type LoginFormValues = LoginInput;

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { isAuthenticated } = useAppSelector((state) => state.auth);

  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const redirectParam = searchParams.get('redirect');
  const stateFrom = (location.state as { from?: { pathname: string; search?: string } })?.from;
  const rawTarget = stateFrom ? `${stateFrom.pathname}${stateFrom.search || ''}` : redirectParam;
  const safeDestination = getSafeRedirectUrl(rawTarget, '/');

  const stateMessage = (location.state as { message?: string })?.message;
  const queryMessage = searchParams.get('message');
  const flashMessage = stateMessage || queryMessage;
  const isRegistrationSuccess = (location.state as { registered?: boolean })?.registered;

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    defaultValues: {
      email: (location.state as { email?: string })?.email || '',
      password: '',
    },
    mode: 'onBlur',
  });

  const loginMutation = useLogin();

  React.useEffect(() => {
    if (isAuthenticated) {
      navigate(safeDestination, { replace: true });
    }
  }, [isAuthenticated, navigate, safeDestination]);

  const onSubmit = async (data: LoginFormValues) => {
    setServerError(null);

    try {
      await loginMutation.mutateAsync({
        email: data.email.trim(),
        password: data.password,
      });

      toast.success('Đăng nhập thành công!');
      navigate(safeDestination, { replace: true });
    } catch (err: unknown) {
      let friendlyMsg =
        'Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng và thử lại.';
      if (err instanceof ApiError) {
        if (err.statusCode === 401 || err.code === 'UNAUTHORIZED') {
          if (
            err.message.toLowerCase().includes('inactive') ||
            err.message.toLowerCase().includes('bị khóa')
          ) {
            friendlyMsg =
              'Tài khoản của bạn đã bị khóa hoặc không còn hoạt động. Vui lòng liên hệ quản trị viên.';
          } else {
            friendlyMsg =
              'Email hoặc mật khẩu không chính xác. Vui lòng kiểm tra lại.';
          }
        } else if (err.statusCode === 403 || err.code === 'FORBIDDEN') {
          friendlyMsg =
            'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ quản trị viên.';
        } else {
          friendlyMsg =
            err.message || 'Đăng nhập không thành công. Vui lòng thử lại.';
        }
      } else if (err instanceof Error) {
        friendlyMsg = err.message;
      }

      setServerError(friendlyMsg);
      toast.error(friendlyMsg);
    }
  };

  const isLoading = isSubmitting || loginMutation.isPending;

  return (
    <div className="w-full max-w-[440px] mx-auto bg-surface border border-hairline rounded-lg p-6 sm:p-8">
      {/* Mode Tabs */}
      <div
        className="grid grid-cols-2 gap-1 bg-canvas p-1 rounded-lg border border-hairline mb-6"
        role="tablist"
      >
        <span
          role="tab"
          aria-selected="true"
          className="h-9 rounded-md text-sm font-semibold bg-surface text-ink border border-hairline flex items-center justify-center"
        >
          Đăng nhập
        </span>
        <Link
          to={
            redirectParam
              ? `/register?redirect=${encodeURIComponent(redirectParam)}`
              : '/register'
          }
          role="tab"
          aria-selected="false"
          className="h-9 rounded-md text-sm font-medium text-muted hover:text-ink flex items-center justify-center transition-colors"
        >
          Đăng ký
        </Link>
      </div>

      {/* Flash Message Banner */}
      {flashMessage && !serverError && (
        <div
          className={`mb-5 p-3 rounded-lg border text-xs sm:text-sm flex items-start gap-2.5 ${
            isRegistrationSuccess
              ? 'bg-emerald/10 border-emerald/25 text-emerald'
              : 'bg-amber/10 border-amber/25 text-amber'
          }`}
          role="status"
        >
          {isRegistrationSuccess ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 stroke-[1.5]" />
          ) : (
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 stroke-[1.5]" />
          )}
          <div className="min-w-0">
            <p className="font-semibold">
              {isRegistrationSuccess ? 'Đăng ký thành công' : 'Thông báo'}
            </p>
            <p className="mt-0.5 text-xs">{flashMessage}</p>
          </div>
        </div>
      )}

      {/* Server Error Alert */}
      {serverError && (
        <div
          className="mb-5 p-3 rounded-lg bg-vermilion/5 border border-vermilion/30 text-vermilion text-xs sm:text-sm flex items-start gap-2.5"
          role="alert"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 stroke-[1.5]" />
          <span>{serverError}</span>
        </div>
      )}

      {/* Login Form */}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div>
          <h1 className="text-xl font-bold tracking-[-0.01em] text-ink">
            Chào mừng trở lại
          </h1>
          <p className="text-sm text-muted mt-1">
            Đăng nhập để tham gia đấu giá và quản lý đơn hàng.
          </p>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="email" className="block text-sm font-medium text-ink">
            Email <span className="text-vermilion">*</span>
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            autoFocus
            placeholder="name@example.com"
            disabled={isLoading}
            className={`w-full h-11 px-3.5 rounded-lg bg-surface border text-sm text-ink placeholder:text-muted focus:outline-none transition-colors ${
              errors.email
                ? 'border-vermilion focus:border-vermilion'
                : 'border-hairline focus:border-ink'
            } disabled:bg-stone disabled:cursor-not-allowed`}
            {...register('email', {
              required: 'Vui lòng nhập địa chỉ email',
              pattern: {
                value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                message: 'Địa chỉ email không đúng định dạng',
              },
            })}
          />
          {errors.email && (
            <p className="text-xs text-vermilion flex items-center gap-1">
              <AlertCircle className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>{errors.email.message}</span>
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="password"
            className="block text-sm font-medium text-ink"
          >
            Mật khẩu <span className="text-vermilion">*</span>
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Nhập mật khẩu"
              disabled={isLoading}
              className={`w-full h-11 pl-3.5 pr-11 rounded-lg bg-surface border text-sm text-ink placeholder:text-muted focus:outline-none transition-colors ${
                errors.password
                  ? 'border-vermilion focus:border-vermilion'
                  : 'border-hairline focus:border-ink'
              } disabled:bg-stone disabled:cursor-not-allowed`}
              {...register('password', {
                required: 'Vui lòng nhập mật khẩu',
                maxLength: {
                  value: 72,
                  message: 'Mật khẩu tối đa 72 ký tự',
                },
              })}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-0 top-0 h-11 w-11 flex items-center justify-center text-muted hover:text-ink transition-colors"
              tabIndex={-1}
              aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4 stroke-[1.5]" />
              ) : (
                <Eye className="h-4 w-4 stroke-[1.5]" />
              )}
            </button>
          </div>
          {errors.password && (
            <p className="text-xs text-vermilion flex items-center gap-1">
              <AlertCircle className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>{errors.password.message}</span>
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full h-11 rounded-lg bg-vermilion hover:bg-vermilion/90 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isLoading ? (
            <>
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              <span>Đang đăng nhập...</span>
            </>
          ) : (
            <span>Đăng nhập</span>
          )}
        </button>
      </form>

      <div className="mt-6 pt-4 border-t border-hairline text-center text-xs text-muted">
        Chưa có tài khoản?{' '}
        <Link
          to={
            redirectParam
              ? `/register?redirect=${encodeURIComponent(redirectParam)}`
              : '/register'
          }
          className="font-semibold text-vermilion hover:underline"
        >
          Đăng ký ngay
        </Link>
      </div>
    </div>
  );
};
