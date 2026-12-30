import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { useMe, useUpdateProfile } from './hooks/useAuth';
import { performLogout } from './services/performLogout';
import { ApiError } from '@/api/client';
import {
  mapUploadErrorMessage,
  uploadImageToCloudinary,
  validateImageFile,
} from '@/api/upload.api';
import {
  AppImage,
  ErrorState,
  Skeleton,
  StatusBadge,
} from '@/components/common';
import {
  AlertCircle,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Info,
  Lock,
  LogOut,
  RotateCcw,
  Save,
  ShieldCheck,
  Upload,
} from 'lucide-react';
import type { UpdateProfileInput } from '@/api/auth.api';

interface ProfileFormValues {
  name: string;
  avatarUrl: string;
}

export const ProfilePage: React.FC = () => {
  const { data: user, isLoading, isError, error, refetch } = useMe();
  const updateMutation = useUpdateProfile();

  const [copiedId, setCopiedId] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    control,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    defaultValues: {
      name: '',
      avatarUrl: '',
    },
    mode: 'onChange',
  });

  useEffect(() => {
    if (user) {
      reset({
        name: user.name ?? '',
        avatarUrl: user.avatarUrl ?? '',
      });
    }
  }, [user, reset]);

  const watchedName = useWatch({ control, name: 'name' }) ?? '';
  const watchedAvatarUrl = useWatch({ control, name: 'avatarUrl' }) ?? '';

  const trimmedName = watchedName.trim();
  const normalizedAvatar = watchedAvatarUrl.trim() || null;
  const originalAvatar = user?.avatarUrl || null;
  const isNameChanged = trimmedName !== (user?.name ?? '');
  const isAvatarChanged = normalizedAvatar !== originalAvatar;
  const isFormChanged = isNameChanged || isAvatarChanged;

  const isValidAvatarUrl =
    !normalizedAvatar ||
    (/^https?:\/\/.+/i.test(normalizedAvatar) &&
      normalizedAvatar.length <= 2048);

  const isValidName = trimmedName.length >= 1 && trimmedName.length <= 100;
  const isFormValid =
    isValidName && isValidAvatarUrl && !errors.name && !errors.avatarUrl;

  const isSaveDisabled =
    !isFormChanged ||
    !isFormValid ||
    updateMutation.isPending ||
    isUploadingAvatar ||
    isLoading;

  const handleAvatarFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const check = validateImageFile(file);
    if (!check.valid) {
      toast.error(check.error || 'Tệp ảnh không hợp lệ.');
      return;
    }

    setIsUploadingAvatar(true);
    setServerError(null);
    setSuccessMessage(null);

    try {
      const secureUrl = await uploadImageToCloudinary('avatar', file);
      setValue('avatarUrl', secureUrl, {
        shouldDirty: true,
        shouldValidate: true,
      });
      toast.success(
        'Đã tải ảnh đại diện lên. Bấm "Lưu thay đổi" để cập nhật hồ sơ.'
      );
    } catch (err: unknown) {
      toast.error(mapUploadErrorMessage(err));
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleCopyUserId = async () => {
    if (!user?.id) return;
    try {
      await navigator.clipboard.writeText(user.id);
      setCopiedId(true);
      toast.success('Đã sao chép mã người dùng');
      setTimeout(() => setCopiedId(false), 2000);
    } catch {
      toast.error('Không thể sao chép vào khay nhớ tạm');
    }
  };

  const onSubmit = async (data: ProfileFormValues) => {
    setSuccessMessage(null);
    setServerError(null);

    const payload: UpdateProfileInput = {
      name: data.name.trim(),
      avatarUrl: data.avatarUrl.trim() ? data.avatarUrl.trim() : null,
    };

    try {
      await updateMutation.mutateAsync(payload);
      const msg = 'Cập nhật hồ sơ cá nhân thành công!';
      setSuccessMessage(msg);
      toast.success(msg);
    } catch (err: unknown) {
      let friendlyMsg =
        'Không thể kết nối đến máy chủ. Vui lòng thử lại sau.';
      if (err instanceof ApiError) {
        if (err.statusCode === 400 || err.code === 'INVALID_REQUEST') {
          friendlyMsg =
            err.message || 'Dữ liệu gửi lên không hợp lệ. Vui lòng kiểm tra lại.';
        } else {
          friendlyMsg = err.message || 'Cập nhật thất bại. Vui lòng thử lại.';
        }
      } else if (err instanceof Error) {
        friendlyMsg = err.message;
      }
      setServerError(friendlyMsg);
      toast.error(friendlyMsg);
    }
  };

  const handleLogout = async () => {
    await performLogout({ callApi: true });
  };

  if (isLoading) {
    return (
      <div className="max-w-[820px] mx-auto space-y-6 pb-12">
        <div className="space-y-2">
          <Skeleton className="h-8 w-52" />
          <Skeleton className="h-4 w-80" />
        </div>
        <div className="bg-surface border border-hairline rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-5">
            <Skeleton className="w-24 h-24 rounded-full shrink-0" />
            <div className="space-y-2 flex-1">
              <Skeleton className="h-6 w-48" />
              <Skeleton className="h-4 w-64" />
            </div>
          </div>
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-12 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (isError || !user) {
    return (
      <div className="max-w-[820px] mx-auto my-8 space-y-4">
        <ErrorState
          title="Không thể tải thông tin hồ sơ"
          error={error}
          onRetry={() => void refetch()}
        />
        <div className="flex justify-center">
          <button
            type="button"
            onClick={handleLogout}
            className="h-10 px-4 rounded-xl border border-danger-border bg-surface hover:bg-danger-soft text-sm font-semibold text-danger-strong inline-flex items-center gap-2 transition-colors"
          >
            <LogOut className="h-4 w-4 stroke-[1.75]" />
            <span>Đăng xuất</span>
          </button>
        </div>
      </div>
    );
  }

  const previewAvatarUrl = isValidAvatarUrl ? normalizedAvatar : null;

  const handleResetChanges = () => {
    setServerError(null);
    setSuccessMessage(null);
    reset({
      name: user.name ?? '',
      avatarUrl: user.avatarUrl ?? '',
    });
  };

  return (
    <div className="max-w-[820px] mx-auto space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-hairline pb-5">
        <div className="space-y-2">
          <span className="inline-flex items-center px-3 py-1 rounded-full bg-primary-container text-on-primary-container text-xs font-bold uppercase tracking-wider">
            Quản lý tài khoản
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-[-0.02em] text-ink">
            Hồ sơ người dùng
          </h1>
          <p className="text-sm sm:text-base text-muted">
            Quản lý thông tin tài khoản, ảnh đại diện và vai trò của bạn trên AuctionHub.
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="h-10 px-4 rounded-xl border border-danger-border bg-surface hover:bg-danger-soft text-sm font-semibold text-danger-strong inline-flex items-center gap-2 transition-colors shrink-0"
        >
          <LogOut className="h-4 w-4 stroke-[1.75]" />
          <span>Đăng xuất</span>
        </button>
      </div>

      {/* Unified Profile Card (Image 6 structure with strictly real DB fields) */}
      <div className="bg-surface border border-hairline rounded-2xl shadow-xs p-6 sm:p-8 space-y-8">
        {/* Top Identity Row */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-6 pb-7 border-b border-hairline">
          <div className="relative w-24 h-24 shrink-0">
            <AppImage
              src={previewAvatarUrl}
              alt={user.name || 'Ảnh đại diện'}
              variant="avatar"
              fallbackText={user.name || user.email}
              className="w-24 h-24 rounded-full object-cover ring-4 ring-primary-container border border-hairline"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={updateMutation.isPending || isUploadingAvatar}
              title="Thay đổi ảnh đại diện"
              aria-label="Thay đổi ảnh đại diện"
              className="absolute bottom-0 right-0 w-9 h-9 rounded-full bg-primary hover:bg-primary-hover text-white border-2 border-surface shadow-sm flex items-center justify-center transition-colors disabled:opacity-50"
            >
              <Camera className="h-4 w-4 stroke-[2]" />
            </button>
          </div>

          <div className="min-w-0 space-y-2 flex-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-2xl font-extrabold text-ink truncate">
                {user.name ?? 'Người dùng'}
              </h2>
              <StatusBadge domain="role" status={user.role} size="md" />
              {user.role === 'USER' && (
                <Link
                  to="/become-seller"
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-primary hover:bg-primary-hover text-white text-xs font-bold transition-colors"
                >
                  Đăng ký Người bán
                </Link>
              )}
            </div>
            <p className="text-sm text-muted truncate">{user.email}</p>
          </div>
        </div>

        {/* Section 1: Fixed System Info (Read-Only) */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm sm:text-base font-bold text-ink inline-flex items-center gap-2">
              <Lock className="h-4 w-4 text-muted stroke-[1.75]" />
              <span>Thông tin hệ thống cố định</span>
            </h3>
            <span className="text-xs font-bold uppercase tracking-wider text-subtle">
              Không thể tự chỉnh sửa
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="p-4 rounded-xl bg-surface-low border border-hairline space-y-1.5">
              <span className="block text-xs font-semibold text-muted">
                Mã định danh thành viên (UUID)
              </span>
              <div className="flex items-center gap-2">
                <span className="num text-xs sm:text-sm font-bold text-ink bg-surface border border-hairline rounded-lg px-3 py-1.5 truncate flex-1">
                  {user.id}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyUserId()}
                  title="Sao chép UUID"
                  aria-label="Sao chép mã người dùng"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-primary/20 bg-surface text-primary hover:bg-primary-container transition-colors shrink-0"
                >
                  {copiedId ? (
                    <Check className="w-4 h-4 text-emerald-strong stroke-[2]" />
                  ) : (
                    <Copy className="w-4 h-4 stroke-[1.75]" />
                  )}
                </button>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-surface-low border border-hairline space-y-1.5">
              <span className="block text-xs font-semibold text-muted">
                Email đăng ký (Cố định)
              </span>
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface border border-hairline text-sm font-semibold text-ink min-h-[36px]">
                <Lock className="h-3.5 w-3.5 text-subtle shrink-0 stroke-[1.75]" />
                <span className="truncate">{user.email}</span>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-surface-low border border-hairline flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <span className="block text-xs font-semibold text-muted">
                Vai trò tài khoản được cấp phép
              </span>
              <p className="text-sm font-bold text-ink flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-primary stroke-[1.75]" />
                <span>
                  {user.role === 'ADMIN'
                    ? 'Quản trị viên (ADMIN)'
                    : user.role === 'SELLER'
                    ? 'Người bán & Người đấu giá (SELLER)'
                    : 'Thành viên tham gia đấu giá (USER)'}
                </span>
              </p>
            </div>
            <StatusBadge domain="role" status={user.role} size="md" />
          </div>
        </section>

        <div className="border-t border-hairline" />

        {/* Section 2: Editable Display Info */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm sm:text-base font-bold text-ink">
              Thông tin hồ sơ hiển thị
            </h3>
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              Cho phép chỉnh sửa
            </span>
          </div>

          {serverError && (
            <div
              className="p-4 rounded-xl bg-danger-soft border border-danger-border text-danger-strong text-sm flex items-start gap-2.5"
              role="alert"
            >
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 stroke-[1.75]" />
              <span>{serverError}</span>
            </div>
          )}

          {successMessage && (
            <div
              className="p-4 rounded-xl bg-emerald-soft border border-emerald-border text-emerald-strong text-sm font-semibold flex items-center gap-2.5"
              role="status"
            >
              <CheckCircle2 className="w-5 h-5 shrink-0 stroke-[1.75]" />
              <span>{successMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
            <div className="space-y-2">
              <label htmlFor="name" className="block text-sm font-bold text-ink">
                Họ và tên hiển thị <span className="text-danger-strong">*</span>
              </label>
              <input
                id="name"
                type="text"
                placeholder="Nhập họ và tên"
                disabled={updateMutation.isPending}
                className={`w-full h-12 px-4 rounded-xl bg-surface-low border text-base font-medium text-ink placeholder:text-subtle focus:bg-surface outline-none transition-colors ${
                  errors.name
                    ? 'border-danger focus:border-danger'
                    : 'border-hairline focus:border-primary'
                } disabled:bg-surface-container disabled:cursor-not-allowed`}
                {...register('name', {
                  required: 'Họ và tên không được để trống',
                  validate: (val) => {
                    const trimmed = val.trim();
                    if (!trimmed)
                      return 'Họ và tên không được chỉ chứa khoảng trắng';
                    if (trimmed.length > 100) return 'Họ và tên tối đa 100 ký tự';
                    return true;
                  },
                })}
              />
              {errors.name && (
                <p className="text-xs sm:text-sm text-danger-strong flex items-center gap-1.5">
                  <AlertCircle className="h-4 w-4 stroke-[1.75]" />
                  <span>{errors.name.message}</span>
                </p>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="avatarUrl"
                  className="block text-sm font-bold text-ink"
                >
                  Đường dẫn ảnh đại diện (Avatar URL)
                </label>
                <span className="text-xs text-muted">
                  Để trống để xóa avatar
                </span>
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  id="avatarUrl"
                  type="url"
                  placeholder="https://example.com/avatar.jpg"
                  disabled={updateMutation.isPending || isUploadingAvatar}
                  className={`flex-1 h-12 px-4 rounded-xl bg-surface-low border text-sm text-ink placeholder:text-subtle focus:bg-surface outline-none transition-colors ${
                    errors.avatarUrl
                      ? 'border-danger focus:border-danger'
                      : 'border-hairline focus:border-primary'
                  } disabled:bg-surface-container disabled:cursor-not-allowed`}
                  {...register('avatarUrl', {
                    validate: (val) => {
                      const trimmed = val.trim();
                      if (!trimmed) return true;
                      if (trimmed.length > 2048)
                        return 'Độ dài URL tối đa 2048 ký tự';
                      if (!/^https?:\/\/.+/i.test(trimmed)) {
                        return 'URL phải bắt đầu bằng http:// hoặc https://';
                      }
                      return true;
                    },
                  })}
                />

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => void handleAvatarFileChange(e)}
                />

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={updateMutation.isPending || isUploadingAvatar}
                  className="h-12 px-5 rounded-xl border border-outline bg-surface hover:border-primary text-sm font-semibold text-ink inline-flex items-center justify-center gap-2 transition-colors shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isUploadingAvatar ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                      <span>Đang tải...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="h-4 w-4 stroke-[1.75]" />
                      <span>Tải ảnh từ máy</span>
                    </>
                  )}
                </button>
              </div>
              {errors.avatarUrl ? (
                <p className="text-xs sm:text-sm text-danger-strong flex items-center gap-1.5">
                  <AlertCircle className="h-4 w-4 stroke-[1.75]" />
                  <span>{errors.avatarUrl.message}</span>
                </p>
              ) : (
                <p className="text-xs text-muted">
                  Hỗ trợ ảnh JPG, PNG, WebP (tối đa 5MB). Để trống nếu muốn dùng avatar chữ cái đầu.
                </p>
              )}
            </div>

            <div className="bg-surface-low border border-hairline rounded-xl p-4 flex items-start gap-2.5 text-xs sm:text-sm text-muted">
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-primary stroke-[1.75]" />
              <span>
                Lưu ý: Nếu tài khoản được Quản trị viên điều chỉnh vai trò, thay đổi sẽ có hiệu lực ở lần làm mới phiên hoặc đăng nhập kế tiếp.
              </span>
            </div>

            {/* Footer Action Strip */}
            <div className="p-4 rounded-xl bg-surface-low border border-hairline flex flex-wrap items-center justify-between gap-4">
              <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-muted">
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    isFormChanged ? 'bg-amber' : 'bg-emerald'
                  }`}
                  aria-hidden="true"
                />
                <span>
                  {!isFormChanged
                    ? 'Đã đồng bộ dữ liệu với máy chủ'
                    : 'Có thay đổi chưa được lưu'}
                </span>
              </div>

              <div className="flex items-center gap-2.5 ml-auto">
                <button
                  type="button"
                  onClick={handleResetChanges}
                  disabled={!isFormChanged || updateMutation.isPending}
                  className="h-12 px-5 rounded-xl border border-outline bg-surface hover:border-primary text-sm font-semibold text-ink inline-flex items-center gap-2 transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <RotateCcw className="h-4 w-4 stroke-[1.75]" />
                  <span>Hủy thay đổi</span>
                </button>

                <button
                  type="submit"
                  disabled={isSaveDisabled}
                  title={
                    !isFormChanged
                      ? 'Chưa có thay đổi nào'
                      : !isFormValid
                      ? 'Dữ liệu không hợp lệ'
                      : 'Lưu thay đổi hồ sơ'
                  }
                  className="h-12 px-6 rounded-xl bg-primary hover:bg-primary-hover text-white text-base font-bold inline-flex items-center gap-2 transition-colors disabled:opacity-40 disabled:cursor-not-allowed shadow-xs"
                >
                  {updateMutation.isPending ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                      <span>Đang lưu...</span>
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4 stroke-[2]" />
                      <span>Lưu thay đổi</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
};
