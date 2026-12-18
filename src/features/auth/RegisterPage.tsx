import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { useRegister } from './hooks/useAuth';
import { useAppSelector } from '@/store';
import { getSafeRedirectUrl } from '@/lib/redirect';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { mapAuthErrorMessage } from './utils/googleOAuth';
import {
  Eye,
  EyeOff,
  AlertCircle,
  UserPlus,
  User,
  Mail,
  Lock,
  ArrowRight,
} from 'lucide-react';
import type { RegisterInput } from '@/api/auth.api';

interface RegisterFormValues extends RegisterInput {
  confirmPassword: string;
}

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isAuthenticated } = useAppSelector((state) => state.auth);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const redirectParam = searchParams.get('redirect');
  const safeDestination = getSafeRedirectUrl(redirectParam, '/');

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    defaultValues: {
      name: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
    mode: 'onBlur',
  });

  const registerMutation = useRegister();

  React.useEffect(() => {
    if (isAuthenticated) {
      navigate(safeDestination, { replace: true });
    }
  }, [isAuthenticated, navigate, safeDestination]);

  const onSubmit = async (data: RegisterFormValues) => {
    setServerError(null);

    try {
      await registerMutation.mutateAsync({
        name: data.name.trim(),
        email: data.email.trim(),
        password: data.password,
      });

      toast.success('Đăng ký tài khoản thành công! Vui lòng đăng nhập.');

      navigate(
        redirectParam
          ? `/login?redirect=${encodeURIComponent(redirectParam)}`
          : '/login',
        {
          state: {
            registered: true,
            email: data.email.trim(),
            message:
              'Đăng ký tài khoản thành công! Vui lòng đăng nhập để bắt đầu.',
          },
          replace: true,
        }
      );
    } catch (err: unknown) {
      const friendlyMsg = mapAuthErrorMessage(err, 'register');
      setServerError(friendlyMsg);
      toast.error(friendlyMsg);
    }
  };

  const isLoading = isSubmitting || registerMutation.isPending;

  return (
    <div className="w-full max-w-[440px] mx-auto space-y-6">
      {/* Header */}
      <div className="space-y-2">
        <div className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
          <UserPlus className="h-4 w-4 stroke-[2]" />
          <span>Tạo tài khoản thành viên</span>
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-ink">
          Tạo tài khoản mới
        </h1>
        <p className="text-sm sm:text-base text-muted leading-relaxed">
          Đăng ký tài khoản để bắt đầu đặt giá trên AuctionHub.
        </p>
      </div>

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
          Hoặc đăng ký bằng Email
        </span>
        <span className="h-px flex-1 bg-hairline" aria-hidden="true" />
      </div>

      {/* Register Form */}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <label
            htmlFor="name"
            className="block text-sm font-semibold text-ink"
          >
            Họ và tên <span className="text-danger-strong">*</span>
          </label>
          <div className="relative">
            <User
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-subtle stroke-[1.75]"
              aria-hidden="true"
            />
            <input
              id="name"
              type="text"
              autoComplete="name"
              autoFocus
              placeholder="Nguyễn Văn A"
              disabled={isLoading}
              className={`w-full h-12 pl-11 pr-4 rounded-xl bg-surface-low focus:bg-surface border text-sm sm:text-base text-ink placeholder:text-subtle focus:outline-none transition-colors ${
                errors.name
                  ? 'border-danger focus:border-danger'
                  : 'border-hairline focus:border-primary'
              } disabled:opacity-60 disabled:cursor-not-allowed`}
              {...register('name', {
                required: 'Vui lòng nhập họ và tên',
                validate: (val) => {
                  const trimmed = val.trim();
                  if (!trimmed) return 'Họ và tên không được để trống';
                  if (trimmed.length > 100) return 'Họ và tên tối đa 100 ký tự';
                  return true;
                },
              })}
            />
          </div>
          {errors.name && (
            <p className="text-xs sm:text-sm text-danger-strong flex items-center gap-1">
              <AlertCircle className="h-3.5 w-3.5 shrink-0 stroke-[1.75]" />
              <span>{errors.name.message}</span>
            </p>
          )}
        </div>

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
              placeholder="name@example.com"
              disabled={isLoading}
              className={`w-full h-12 pl-11 pr-4 rounded-xl bg-surface-low focus:bg-surface border text-sm sm:text-base text-ink placeholder:text-subtle focus:outline-none transition-colors ${
                errors.email
                  ? 'border-danger focus:border-danger'
                  : 'border-hairline focus:border-primary'
              } disabled:opacity-60 disabled:cursor-not-allowed`}
              {...register('email', {
                required: 'Vui lòng nhập địa chỉ email',
                maxLength: {
                  value: 254,
                  message: 'Email tối đa 254 ký tự',
                },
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
              autoComplete="new-password"
              placeholder="Tối thiểu 8 ký tự"
              disabled={isLoading}
              className={`w-full h-12 pl-11 pr-12 rounded-xl bg-surface-low focus:bg-surface border text-sm sm:text-base text-ink placeholder:text-subtle focus:outline-none transition-colors ${
                errors.password
                  ? 'border-danger focus:border-danger'
                  : 'border-hairline focus:border-primary'
              } disabled:opacity-60 disabled:cursor-not-allowed`}
              {...register('password', {
                required: 'Vui lòng nhập mật khẩu',
                minLength: {
                  value: 8,
                  message: 'Mật khẩu phải có ít nhất 8 ký tự',
                },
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

        <div className="space-y-1.5">
          <label
            htmlFor="confirmPassword"
            className="block text-sm font-semibold text-ink"
          >
            Xác nhận mật khẩu <span className="text-danger-strong">*</span>
          </label>
          <div className="relative">
            <Lock
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-subtle stroke-[1.75]"
              aria-hidden="true"
            />
            <input
              id="confirmPassword"
              type={showConfirmPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Nhập lại mật khẩu"
              disabled={isLoading}
              className={`w-full h-12 pl-11 pr-12 rounded-xl bg-surface-low focus:bg-surface border text-sm sm:text-base text-ink placeholder:text-subtle focus:outline-none transition-colors ${
                errors.confirmPassword
                  ? 'border-danger focus:border-danger'
                  : 'border-hairline focus:border-primary'
              } disabled:opacity-60 disabled:cursor-not-allowed`}
              {...register('confirmPassword', {
                required: 'Vui lòng xác nhận lại mật khẩu',
                validate: (val) =>
                  val === getValues('password') ||
                  'Mật khẩu xác nhận không khớp',
              })}
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              className="absolute right-0 top-0 h-12 w-12 flex items-center justify-center text-muted hover:text-ink transition-colors"
              tabIndex={-1}
              aria-label={
                showConfirmPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'
              }
            >
              {showConfirmPassword ? (
                <EyeOff className="h-4 w-4 stroke-[1.75]" />
              ) : (
                <Eye className="h-4 w-4 stroke-[1.75]" />
              )}
            </button>
          </div>
          {errors.confirmPassword && (
            <p className="text-xs sm:text-sm text-danger-strong flex items-center gap-1">
              <AlertCircle className="h-3.5 w-3.5 shrink-0 stroke-[1.75]" />
              <span>{errors.confirmPassword.message}</span>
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
              <span>Đang xử lý đăng ký...</span>
            </>
          ) : (
            <>
              <span>Đăng ký tài khoản</span>
              <ArrowRight className="h-4 w-4 stroke-[2]" />
            </>
          )}
        </button>
      </form>

      {/* Bottom Switch */}
      <div className="rounded-xl bg-surface-low border border-hairline/70 py-3.5 px-4 text-center text-sm text-muted">
        Đã có tài khoản?{' '}
        <Link
          to={
            redirectParam
              ? `/login?redirect=${encodeURIComponent(redirectParam)}`
              : '/login'
          }
          className="font-bold text-primary hover:underline"
        >
          Đăng nhập ngay
        </Link>
      </div>
    </div>
  );
};
