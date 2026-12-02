import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { useRegister } from './hooks/useAuth';
import { useAppSelector } from '@/store';
import { getSafeRedirectUrl } from '@/lib/redirect';
import { ApiError } from '@/api/client';
import { Eye, EyeOff, AlertCircle } from 'lucide-react';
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
      let friendlyMsg =
        'Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng và thử lại.';
      if (err instanceof ApiError) {
        if (err.statusCode === 409 || err.code === 'CONFLICT') {
          friendlyMsg =
            'Địa chỉ email này đã được sử dụng trên hệ thống. Vui lòng đăng nhập hoặc sử dụng email khác.';
        } else if (err.statusCode === 400 || err.code === 'INVALID_REQUEST') {
          friendlyMsg =
            err.message ||
            'Thông tin đăng ký không hợp lệ. Vui lòng kiểm tra lại.';
        } else {
          friendlyMsg =
            err.message || 'Đăng ký không thành công. Vui lòng thử lại.';
        }
      } else if (err instanceof Error) {
        friendlyMsg = err.message;
      }

      setServerError(friendlyMsg);
      toast.error(friendlyMsg);
    }
  };

  const isLoading = isSubmitting || registerMutation.isPending;

  return (
    <div className="w-full max-w-[440px] mx-auto bg-surface border border-hairline rounded-lg p-6 sm:p-8">
      {/* Mode Tabs */}
      <div
        className="grid grid-cols-2 gap-1 bg-canvas p-1 rounded-lg border border-hairline mb-6"
        role="tablist"
      >
        <Link
          to={
            redirectParam
              ? `/login?redirect=${encodeURIComponent(redirectParam)}`
              : '/login'
          }
          role="tab"
          aria-selected="false"
          className="h-9 rounded-md text-sm font-medium text-muted hover:text-ink flex items-center justify-center transition-colors"
        >
          Đăng nhập
        </Link>
        <span
          role="tab"
          aria-selected="true"
          className="h-9 rounded-md text-sm font-semibold bg-surface text-ink border border-hairline flex items-center justify-center"
        >
          Đăng ký
        </span>
      </div>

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

      {/* Register Form */}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div>
          <h1 className="text-xl font-bold tracking-[-0.01em] text-ink">
            Tạo tài khoản mới
          </h1>
          <p className="text-sm text-muted mt-1">
            Đăng ký tài khoản để bắt đầu đặt giá trên AuctionHub.
          </p>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="name" className="block text-sm font-medium text-ink">
            Họ và tên <span className="text-vermilion">*</span>
          </label>
          <input
            id="name"
            type="text"
            autoComplete="name"
            autoFocus
            placeholder="Nguyễn Văn A"
            disabled={isLoading}
            className={`w-full h-11 px-3.5 rounded-lg bg-surface border text-sm text-ink placeholder:text-muted focus:outline-none transition-colors ${
              errors.name
                ? 'border-vermilion focus:border-vermilion'
                : 'border-hairline focus:border-ink'
            } disabled:bg-stone disabled:cursor-not-allowed`}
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
          {errors.name && (
            <p className="text-xs text-vermilion flex items-center gap-1">
              <AlertCircle className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>{errors.name.message}</span>
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="email" className="block text-sm font-medium text-ink">
            Email <span className="text-vermilion">*</span>
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="name@example.com"
            disabled={isLoading}
            className={`w-full h-11 px-3.5 rounded-lg bg-surface border text-sm text-ink placeholder:text-muted focus:outline-none transition-colors ${
              errors.email
                ? 'border-vermilion focus:border-vermilion'
                : 'border-hairline focus:border-ink'
            } disabled:bg-stone disabled:cursor-not-allowed`}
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
              autoComplete="new-password"
              placeholder="Tối thiểu 8 ký tự"
              disabled={isLoading}
              className={`w-full h-11 pl-3.5 pr-11 rounded-lg bg-surface border text-sm text-ink placeholder:text-muted focus:outline-none transition-colors ${
                errors.password
                  ? 'border-vermilion focus:border-vermilion'
                  : 'border-hairline focus:border-ink'
              } disabled:bg-stone disabled:cursor-not-allowed`}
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

        <div className="space-y-1.5">
          <label
            htmlFor="confirmPassword"
            className="block text-sm font-medium text-ink"
          >
            Xác nhận mật khẩu <span className="text-vermilion">*</span>
          </label>
          <div className="relative">
            <input
              id="confirmPassword"
              type={showConfirmPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Nhập lại mật khẩu"
              disabled={isLoading}
              className={`w-full h-11 pl-3.5 pr-11 rounded-lg bg-surface border text-sm text-ink placeholder:text-muted focus:outline-none transition-colors ${
                errors.confirmPassword
                  ? 'border-vermilion focus:border-vermilion'
                  : 'border-hairline focus:border-ink'
              } disabled:bg-stone disabled:cursor-not-allowed`}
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
              className="absolute right-0 top-0 h-11 w-11 flex items-center justify-center text-muted hover:text-ink transition-colors"
              tabIndex={-1}
              aria-label={
                showConfirmPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'
              }
            >
              {showConfirmPassword ? (
                <EyeOff className="h-4 w-4 stroke-[1.5]" />
              ) : (
                <Eye className="h-4 w-4 stroke-[1.5]" />
              )}
            </button>
          </div>
          {errors.confirmPassword && (
            <p className="text-xs text-vermilion flex items-center gap-1">
              <AlertCircle className="h-3.5 w-3.5 stroke-[1.5]" />
              <span>{errors.confirmPassword.message}</span>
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
              <span>Đang xử lý đăng ký...</span>
            </>
          ) : (
            <span>Đăng ký tài khoản</span>
          )}
        </button>
      </form>

      <div className="mt-6 pt-4 border-t border-hairline text-center text-xs text-muted">
        Đã có tài khoản?{' '}
        <Link
          to={
            redirectParam
              ? `/login?redirect=${encodeURIComponent(redirectParam)}`
              : '/login'
          }
          className="font-semibold text-vermilion hover:underline"
        >
          Đăng nhập ngay
        </Link>
      </div>
    </div>
  );
};
