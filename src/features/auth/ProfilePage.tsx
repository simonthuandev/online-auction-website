import React, { useEffect, useRef, useState } from 'react';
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
  Check,
  CheckCircle2,
  Copy,
  Info,
  LogOut,
  Save,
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
      <div className="max-w-[680px] mx-auto space-y-6">
        <div className="space-y-2">
          <Skeleton className="h-7 w-44" />
          <Skeleton className="h-4 w-72" />
        </div>
        <div className="bg-surface border border-hairline rounded-lg p-6 space-y-5">
          <div className="flex items-center gap-4">
            <Skeleton className="w-20 h-20 rounded-full shrink-0" />
            <div className="space-y-2 flex-1">
              <Skeleton className="h-5 w-44" />
              <Skeleton className="h-4 w-56" />
            </div>
          </div>
          <Skeleton className="h-11 w-full rounded-lg" />
          <Skeleton className="h-11 w-full rounded-lg" />
        </div>
      </div>
    );
  }

  if (isError || !user) {
    return (
      <div className="max-w-[680px] mx-auto my-8 space-y-4">
        <ErrorState
          title="Không thể tải thông tin hồ sơ"
          error={error}
          onRetry={() => void refetch()}
        />
        <div className="flex justify-center">
          <button
            type="button"
            onClick={handleLogout}
            className="h-9 px-4 rounded-lg border border-hairline bg-surface hover:border-vermilion text-xs font-semibold text-vermilion inline-flex items-center gap-2 transition-colors"
          >
            <LogOut className="h-3.5 w-3.5 stroke-[1.5]" />
            <span>Đăng xuất</span>
          </button>
        </div>
      </div>
    );
  }

  const previewAvatarUrl = isValidAvatarUrl ? normalizedAvatar : null;

  return (
    <div className="max-w-[680px] mx-auto space-y-6 pb-10">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-ink">
            Hồ sơ cá nhân
          </h1>
          <p className="text-sm text-muted mt-1">
            Quản lý thông tin hiển thị của tài khoản trên AuctionHub.
          </p>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="h-9 px-3.5 rounded-lg border border-hairline bg-surface hover:border-vermilion text-xs font-semibold text-vermilion inline-flex items-center gap-1.5 transition-colors shrink-0"
        >
          <LogOut className="h-3.5 w-3.5 stroke-[1.5]" />
          <span>Đăng xuất</span>
        </button>
      </div>

      {/* Identity Card */}
      <section className="bg-surface border border-hairline rounded-lg p-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-hairline">
          <AppImage
            src={previewAvatarUrl}
            alt={user.name || 'Ảnh đại diện'}
            variant="avatar"
            fallbackText={user.name || user.email}
            className="w-20 h-20 rounded-full object-cover border border-hairline shrink-0"
          />

          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-xl font-bold text-ink truncate">
                {user.name ?? 'Người dùng'}
              </h2>
              <StatusBadge domain="role" status={user.role} />
            </div>
            <p className="text-sm text-muted truncate">{user.email}</p>
          </div>
        </div>

        <dl className="pt-5 space-y-3 text-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <dt className="text-muted">Email đăng nhập (chỉ đọc)</dt>
            <dd className="font-medium text-ink truncate">{user.email}</dd>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <dt className="text-muted">Mã người dùng (UUID)</dt>
            <dd className="flex items-center gap-2 min-w-0">
              <span className="num text-xs font-medium text-ink bg-canvas border border-hairline rounded px-2.5 py-1 truncate">
                {user.id}
              </span>
              <button
                type="button"
                onClick={() => void handleCopyUserId()}
                title="Sao chép UUID"
                aria-label="Sao chép mã người dùng"
                className="inline-flex items-center justify-center w-8 h-8 rounded border border-hairline bg-surface text-muted hover:text-ink hover:border-ink transition-colors shrink-0"
              >
                {copiedId ? (
                  <Check className="w-3.5 h-3.5 text-emerald stroke-[1.5]" />
                ) : (
                  <Copy className="w-3.5 h-3.5 stroke-[1.5]" />
                )}
              </button>
            </dd>
          </div>
        </dl>
      </section>

      {/* Edit Form Card */}
      <section className="bg-surface border border-hairline rounded-lg p-6">
        <h2 className="text-base font-bold text-ink mb-5">
          Cập nhật thông tin
        </h2>

        {serverError && (
          <div
            className="mb-5 p-3 rounded-lg bg-vermilion/5 border border-vermilion/30 text-vermilion text-xs sm:text-sm flex items-start gap-2.5"
            role="alert"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 stroke-[1.5]" />
            <span>{serverError}</span>
          </div>
        )}

        {successMessage && (
          <div
            className="mb-5 p-3 rounded-lg bg-emerald/10 border border-emerald/25 text-emerald text-xs sm:text-sm flex items-center gap-2"
            role="status"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 stroke-[1.5]" />
            <span>{successMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
          <div className="space-y-1.5">
            <label htmlFor="name" className="block text-sm font-medium text-ink">
              Họ và tên hiển thị <span className="text-vermilion">*</span>
            </label>
            <input
              id="name"
              type="text"
              placeholder="Nhập họ và tên"
              disabled={updateMutation.isPending}
              className={`w-full h-11 px-3.5 rounded-lg bg-surface border text-sm text-ink placeholder:text-muted outline-none transition-colors ${
                errors.name
                  ? 'border-vermilion focus:border-vermilion'
                  : 'border-hairline focus:border-ink'
              } disabled:bg-stone disabled:cursor-not-allowed`}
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
              <p className="text-xs text-vermilion flex items-center gap-1">
                <AlertCircle className="h-3.5 w-3.5 stroke-[1.5]" />
                <span>{errors.name.message}</span>
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="avatarUrl"
                className="block text-sm font-medium text-ink"
              >
                Đường dẫn ảnh đại diện (Avatar URL)
              </label>
              <span className="text-xs text-muted">Để trống để xóa avatar</span>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                id="avatarUrl"
                type="url"
                placeholder="https://example.com/avatar.jpg"
                disabled={updateMutation.isPending || isUploadingAvatar}
                className={`flex-1 h-11 px-3.5 rounded-lg bg-surface border text-sm text-ink placeholder:text-muted outline-none transition-colors ${
                  errors.avatarUrl
                    ? 'border-vermilion focus:border-vermilion'
                    : 'border-hairline focus:border-ink'
                } disabled:bg-stone disabled:cursor-not-allowed`}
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
                className="h-11 px-4 rounded-lg border border-hairline bg-surface hover:border-ink text-xs sm:text-sm font-semibold text-ink inline-flex items-center justify-center gap-2 transition-colors shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isUploadingAvatar ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink border-t-transparent" />
                    <span>Đang tải...</span>
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4 stroke-[1.5]" />
                    <span>Tải ảnh từ máy</span>
                  </>
                )}
              </button>
            </div>
            {errors.avatarUrl ? (
              <p className="text-xs text-vermilion flex items-center gap-1">
                <AlertCircle className="h-3.5 w-3.5 stroke-[1.5]" />
                <span>{errors.avatarUrl.message}</span>
              </p>
            ) : (
              <p className="text-xs text-muted">
                Để trống nếu muốn sử dụng ảnh đại diện mặc định theo chữ cái đầu.
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-ink">Email</label>
            <input
              type="email"
              value={user.email ?? ''}
              readOnly
              disabled
              className="w-full h-11 px-3.5 rounded-lg bg-canvas border border-hairline text-sm text-muted cursor-not-allowed"
            />
          </div>

          <div className="bg-stone/70 border border-hairline rounded-lg p-3.5 flex items-start gap-2.5 text-xs text-muted">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-ink stroke-[1.5]" />
            <span>
              Lưu ý: Nếu tài khoản được điều chỉnh vai trò, thay đổi sẽ có hiệu
              lực ở lần làm mới phiên hoặc đăng nhập kế tiếp.
            </span>
          </div>

          <div className="pt-2 flex items-center justify-between gap-4">
            <span className="text-xs text-muted">
              {!isFormChanged
                ? 'Chưa có thay đổi nào'
                : 'Có thay đổi chưa được lưu'}
            </span>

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
              className="h-11 px-6 rounded-lg bg-vermilion hover:bg-vermilion/90 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {updateMutation.isPending ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  <span>Đang lưu...</span>
                </>
              ) : (
                <>
                  <Save className="h-4 w-4 stroke-[1.5]" />
                  <span>Lưu thay đổi</span>
                </>
              )}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
};
