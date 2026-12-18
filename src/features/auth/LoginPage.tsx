import React, { useState } from 'react';
import { Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { useLogin } from './hooks/useAuth';
import { useAppSelector } from '@/store';
import { getSafeRedirectUrl } from '@/lib/redirect';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { mapAuthErrorMessage } from './utils/googleOAuth';
import {
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  ShieldAlert,
  Lock,
  Mail,
  ArrowRight,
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
      const friendlyMsg = mapAuthErrorMessage(err, 'login');
      setServerError(friendlyMsg);
      toast.error(friendlyMsg);
    }
  };

  const isLoading = isSubmitting || loginMutation.isPending;

  return (
    <div className="w-full max-w-[440px] mx-auto space-y-6">
      {/* Header */}
      <div className="space-y-2">
        <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
          <Lock className="h-4 w-4 stroke-[2]" />
          <span>Cổng đăng nhập thành viên</span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-ink">
          Chào mừng trở lại
        </h1>
        <p className="text-sm sm:text-base text-muted leading-relaxed">
          Đăng nhập để tham gia đấu giá và quản lý đơn hàng.
        </p>
      </div>

      {/* Flash Message Banner */}
      {flashMessage && !serverError && (
        <div
          className={`p-3.5 rounded-xl border text-sm flex items-start gap-2.5 ${
            isRegistrationSuccess
              ? 'bg-emerald-soft border-emerald-border text-emerald-strong'
              : 'bg-amber-soft border-amber-border text-amber-strong'
          }`}
          role="status"
        >
          {isRegistrationSuccess ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 stroke-[1.75]" />
          ) : (
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 stroke-[1.75]" />
          )}
          <div className="min-w-0">
            <p className="font-bold">
              {isRegistrationSuccess ? 'Đăng ký thành công' : 'Thông báo'}
            </p>
            <p className="mt-0.5 text-xs sm:text-sm">{flashMessage}</p>
          </div>
        </div>
      )}

      {/* Server Error Alert */}
      {serverError && (
        <div
          className="p-3.5 rounded-xl bg-danger-soft border border-danger-border text-danger-strong text-sm flex items-start gap-2.5"
          role="alert"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 stroke-[1.75]" />
          <span>{serverError}</span>
        </div>
      )}

      {/* Google OAuth */}
      <GoogleSignInButton redirectTo={safeDestination} disabled={isLoading} />

      <div className="flex items-center gap-3">
        <span className="h-px flex-1 bg-hairline" aria-hidden="true" />
        <span className="text-xs sm:text-sm font-medium text-muted">
          Hoặc đăng nhập bằng Email
        </span>
        <span className="h-px flex-1 bg-hairline" aria-hidden="true" />
      </div>

      {/* Login Form */}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <label
            htmlFor="email"
            className="block text-sm font-semibold text-ink"
          >
            Địa chỉ Email <span className="text-danger-strong">*</span>
          </label>
          <div className="relative">
            <Mail
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-subtle stroke-[1.75]"
              aria-hidden="true"
            />
            <input
              id="email"
              type="email"
              autoComplete="email"
              autoFocus
              placeholder="name@example.com"
              disabled={isLoading}
              className={`w-full h-12 pl-11 pr-4 rounded-xl bg-surface-low focus:bg-surface border text-sm sm:text-base text-ink placeholder:text-subtle focus:outline-none transition-colors ${
                errors.email
                  ? 'border-danger focus:border-danger'
                  : 'border-hairline focus:border-primary'
              } disabled:opacity-60 disabled:cursor-not-allowed`}
              {...register('email', {
                required: 'Vui lòng nhập địa chỉ email',
                pattern: {
                  value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                  message: 'Địa chỉ email không đúng định dạng',
                },
              })}
            />
          </div>
          {errors.email && (
            <p className="text-xs sm:text-sm text-danger-strong flex items-center gap-1">
              <AlertCircle className="h-3.5 w-3.5 shrink-0 stroke-[1.75]" />
              <span>{errors.email.message}</span>
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="password"
            className="block text-sm font-semibold text-ink"
          >
            Mật khẩu <span className="text-danger-strong">*</span>
          </label>
          <div className="relative">
            <Lock
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-subtle stroke-[1.75]"
              aria-hidden="true"
            />
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="Nhập mật khẩu"
              disabled={isLoading}
              className={`w-full h-12 pl-11 pr-12 rounded-xl bg-surface-low focus:bg-surface border text-sm sm:text-base text-ink placeholder:text-subtle focus:outline-none transition-colors ${
                errors.password
                  ? 'border-danger focus:border-danger'
                  : 'border-hairline focus:border-primary'
              } disabled:opacity-60 disabled:cursor-not-allowed`}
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
              className="absolute right-0 top-0 h-12 w-12 flex items-center justify-center text-muted hover:text-ink transition-colors"
              tabIndex={-1}
              aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4 stroke-[1.75]" />
              ) : (
                <Eye className="h-4 w-4 stroke-[1.75]" />
              )}
            </button>
          </div>
          {errors.password && (
            <p className="text-xs sm:text-sm text-danger-strong flex items-center gap-1">
              <AlertCircle className="h-3.5 w-3.5 shrink-0 stroke-[1.75]" />
              <span>{errors.password.message}</span>
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full h-12 rounded-xl bg-primary hover:bg-primary-hover text-white text-base font-bold shadow-xs inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
        >
          {isLoading ? (
            <>
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
              <span>Đang đăng nhập...</span>
            </>
          ) : (
            <>
              <span>Đăng nhập vào tài khoản</span>
              <ArrowRight className="h-4 w-4 stroke-[2]" />
            </>
          )}
        </button>
      </form>

      {/* Bottom Switch */}
      <div className="rounded-xl bg-surface-low border border-hairline/70 py-3.5 px-4 text-center text-sm text-muted">
        Chưa có tài khoản?{' '}
        <Link
          to={
            redirectParam
              ? `/register?redirect=${encodeURIComponent(redirectParam)}`
              : '/register'
          }
          className="font-bold text-primary hover:underline"
        >
          Đăng ký ngay
        </Link>
      </div>
    </div>
  );
};
