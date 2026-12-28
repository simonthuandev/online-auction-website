import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useAppSelector } from '@/store';
import {
  authApi,
  type CreateSellerApplicationInput,
  type SellerApplication,
} from '@/api/auth.api';
import { uploadApi } from '@/api/upload.api';
import { ApiError } from '@/api/client';
import { formatLocalTime } from '@/lib/time';
import { getOrderErrorStatusCode } from '@/features/orders/utils/orderHelpers';
import { refreshSessionRole } from './services/refreshSessionRole';
import {
  AppImage,
  ErrorState,
  Skeleton,
  StatusBadge,
} from '@/components/common';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  ImagePlus,
  Send,
  Store,
  Upload,
} from 'lucide-react';

const SELLER_APPLICATION_ME_KEY = ['seller-applications', 'me'] as const;

export const BecomeSellerPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { user } = useAppSelector((state) => state.auth);

  const {
    data: application,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery<SellerApplication, Error>({
    queryKey: SELLER_APPLICATION_ME_KEY,
    queryFn: () => authApi.getMySellerApplication(),
    retry: (failureCount, err) => {
      if (getOrderErrorStatusCode(err) === 404) return false;
      return failureCount < 1;
    },
    staleTime: 1000 * 20,
  });

  const isNotFound = getOrderErrorStatusCode(error) === 404;
  const hasExistingApplication = Boolean(application && !isNotFound);

  // Auto-refresh JWT role if application is APPROVED while Redux user is still USER
  useEffect(() => {
    if (application?.status === 'APPROVED' && user?.role === 'USER') {
      void refreshSessionRole(true);
    }
  }, [application?.status, user?.role]);

  const [shopName, setShopName] = useState('');
  const [businessDescription, setBusinessDescription] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [businessLicenseUrl, setBusinessLicenseUrl] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [prefilledId, setPrefilledId] = useState<string | null>(null);

  if (
    application &&
    application.status === 'REJECTED' &&
    application.id !== prefilledId
  ) {
    setPrefilledId(application.id);
    setShopName(application.shopName ?? '');
    setBusinessDescription(application.businessDescription ?? '');
    setPhone(application.phone ?? '');
    setAddress(application.address ?? '');
    setBusinessLicenseUrl(application.businessLicenseUrl ?? '');
  }

  const submitMutation = useMutation<
    SellerApplication,
    Error,
    CreateSellerApplicationInput
  >({
    mutationFn: (payload) => authApi.createSellerApplication(payload),
    onSuccess: (created) => {
      queryClient.setQueryData(SELLER_APPLICATION_ME_KEY, created);
      toast.success('Đã gửi hồ sơ đăng ký Người bán thành công! Vui lòng chờ Quản trị viên xét duyệt.');
    },
  });

  const handleUploadLicense = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setFormError(null);
    setIsUploading(true);
    try {
      const url = await uploadApi.uploadImageToCloudinary('kyc', file);
      setBusinessLicenseUrl(url);
      toast.success('Đã tải ảnh Giấy phép kinh doanh lên thành công.');
    } catch (err) {
      const msg = uploadApi.mapUploadErrorMessage(err);
      setFormError(msg);
      toast.error(msg);
    } finally {
      setIsUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitMutation.isPending || isUploading) return;
    setFormError(null);

    if (shopName.trim().length < 2) {
      setFormError('Tên cửa hàng / đơn vị kinh doanh phải có ít nhất 2 ký tự.');
      return;
    }
    if (businessDescription.trim().length < 10) {
      setFormError('Mô tả ngành hàng / kinh doanh phải có ít nhất 10 ký tự.');
      return;
    }
    if (phone.trim().length < 8) {
      setFormError('Vui lòng nhập số điện thoại liên hệ hợp lệ.');
      return;
    }
    if (address.trim().length < 5) {
      setFormError('Vui lòng nhập địa chỉ kinh doanh đầy đủ.');
      return;
    }
    if (!/^https?:\/\/.+/i.test(businessLicenseUrl.trim())) {
      setFormError(
        'Vui lòng tải ảnh Giấy phép kinh doanh hoặc nhập URL http/https hợp lệ.'
      );
      return;
    }

    try {
      await submitMutation.mutateAsync({
        shopName: shopName.trim(),
        businessDescription: businessDescription.trim(),
        phone: phone.trim(),
        address: address.trim(),
        businessLicenseUrl: businessLicenseUrl.trim(),
      });
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.statusCode === 409) {
          void refetch();
        }
        setFormError(err.message || 'Không thể gửi hồ sơ. Vui lòng kiểm tra lại.');
      } else if (err instanceof Error) {
        setFormError(err.message);
      } else {
        setFormError('Không thể kết nối đến máy chủ.');
      }
    }
  };

  if (isLoading) {
    return (
      <div className="max-w-2xl mx-auto py-8 space-y-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (isError && !isNotFound) {
    return (
      <div className="max-w-2xl mx-auto py-8">
        <ErrorState
          title="Không thể tải trạng thái hồ sơ người bán"
          error={error}
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  const showForm =
    user?.role === 'USER' &&
    (!hasExistingApplication || application?.status === 'REJECTED');

  return (
    <div className="max-w-2xl mx-auto pb-12 space-y-6">
      {/* Header */}
      <div className="flex items-start gap-3 pb-4 border-b border-hairline">
        <div className="p-2.5 rounded-xl bg-primary-container text-primary">
          <Store className="h-6 w-6 stroke-[1.5]" />
        </div>
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-ink">
            Đăng ký trở thành Người bán
          </h1>
          <p className="text-xs sm:text-sm text-muted mt-0.5">
            Quy trình 1 bước đơn giản: điền thông tin cửa hàng và đính kèm ảnh Giấy phép kinh doanh (GPKD).
          </p>
        </div>
      </div>

      {/* Already Seller Banner */}
      {user?.role === 'SELLER' && (
        <div className="p-5 rounded-2xl bg-emerald-soft border border-emerald-border space-y-3">
          <div className="flex items-center gap-2.5 text-emerald-strong font-bold">
            <CheckCircle2 className="h-5 w-5" />
            <span>Tài khoản của bạn đã có quyền Người bán (SELLER)</span>
          </div>
          <p className="text-xs sm:text-sm text-emerald-strong/90">
            Bạn có thể đăng sản phẩm và mở phiên đấu giá ngay bây giờ.
          </p>
          <div className="flex flex-wrap gap-2.5">
            <Link
              to="/seller/products/new"
              className="px-4 py-2 rounded-xl bg-emerald-strong text-white text-xs font-bold hover:opacity-90 transition"
            >
              Đăng sản phẩm mới
            </Link>
            <Link
              to="/seller/auctions/new"
              className="px-4 py-2 rounded-xl bg-surface border border-emerald-border text-emerald-strong text-xs font-bold hover:bg-surface-low transition"
            >
              Tạo phiên đấu giá
            </Link>
          </div>
        </div>
      )}

      {/* Existing Application Status Card */}
      {hasExistingApplication && application && (
        <div className="bg-surface border border-hairline rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-hairline">
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-primary" />
              <span className="text-sm font-bold text-ink">
                Hồ sơ đăng ký của bạn
              </span>
            </div>
            <StatusBadge
              domain="sellerApplication"
              status={application.status}
              size="md"
            />
          </div>

          {application.status === 'PENDING' && (
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-soft border border-amber-border text-xs sm:text-sm text-amber-strong">
              <Clock className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                Hồ sơ đang chờ Quản trị viên xem xét. Ngay khi được duyệt, quyền Người bán sẽ tự động kích hoạt mà không cần đăng xuất.
              </span>
            </div>
          )}

          {application.status === 'REJECTED' && (
            <div className="p-3.5 rounded-xl bg-danger-soft border border-danger-border text-xs sm:text-sm text-danger-strong space-y-1">
              <p className="font-bold">Hồ sơ đã bị từ chối</p>
              {application.rejectionReason && (
                <p>Lý do: {application.rejectionReason}</p>
              )}
              <p className="text-xs opacity-90">
                Bạn có thể chỉnh sửa thông tin và nộp lại ở biểu mẫu bên dưới.
              </p>
            </div>
          )}

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
            <div>
              <dt className="text-muted">Tên cửa hàng</dt>
              <dd className="font-semibold text-ink">{application.shopName}</dd>
            </div>
            <div>
              <dt className="text-muted">Số điện thoại</dt>
              <dd className="num font-semibold text-ink">{application.phone}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-muted">Địa chỉ</dt>
              <dd className="font-semibold text-ink">{application.address}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-muted">Ngày gửi</dt>
              <dd className="num text-ink">
                {formatLocalTime(application.createdAt)}
              </dd>
            </div>
          </dl>
        </div>
      )}

      {/* 1-Step Application Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-surface border border-hairline rounded-2xl p-5 sm:p-6 space-y-5"
        >
          <h2 className="text-base font-bold text-ink">
            {application?.status === 'REJECTED'
              ? 'Cập nhật & Gửi lại hồ sơ'
              : 'Thông tin đăng ký Người bán'}
          </h2>

          {formError && (
            <div
              className="flex items-start gap-2 p-3.5 rounded-xl bg-danger-soft border border-danger-border text-xs sm:text-sm text-danger-strong"
              role="alert"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="kyc-shop-name"
              className="block text-xs font-semibold text-ink"
            >
              Tên cửa hàng / Đơn vị kinh doanh{' '}
              <span className="text-danger-strong">*</span>
            </label>
            <input
              id="kyc-shop-name"
              type="text"
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              placeholder="Ví dụ: Cửa hàng Đồ Cổ Sài Gòn"
              className="block w-full px-3.5 py-2.5 text-sm rounded-xl border border-outline bg-surface text-ink focus:border-primary outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="kyc-phone"
                className="block text-xs font-semibold text-ink"
              >
                Số điện thoại liên hệ{' '}
                <span className="text-danger-strong">*</span>
              </label>
              <input
                id="kyc-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0901234567"
                className="num block w-full px-3.5 py-2.5 text-sm rounded-xl border border-outline bg-surface text-ink focus:border-primary outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="kyc-address"
                className="block text-xs font-semibold text-ink"
              >
                Địa chỉ kinh doanh <span className="text-danger-strong">*</span>
              </label>
              <input
                id="kyc-address"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Số nhà, đường, quận/huyện, tỉnh/thành"
                className="block w-full px-3.5 py-2.5 text-sm rounded-xl border border-outline bg-surface text-ink focus:border-primary outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="kyc-desc"
              className="block text-xs font-semibold text-ink"
            >
              Mô tả ngành hàng kinh doanh{' '}
              <span className="text-danger-strong">*</span>
            </label>
            <textarea
              id="kyc-desc"
              rows={3}
              value={businessDescription}
              onChange={(e) => setBusinessDescription(e.target.value)}
              placeholder="Giới thiệu ngắn gọn về sản phẩm dự kiến đấu giá..."
              className="block w-full px-3.5 py-2.5 text-sm rounded-xl border border-outline bg-surface text-ink focus:border-primary outline-none resize-y"
            />
          </div>

          {/* Business License Upload (purpose: 'kyc') */}
          <div className="space-y-2.5 pt-2 border-t border-hairline">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="kyc-license-url"
                className="block text-xs font-semibold text-ink"
              >
                Ảnh Giấy phép kinh doanh (GPKD){' '}
                <span className="text-danger-strong">*</span>
              </label>

              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary-container text-on-primary-container text-xs font-semibold cursor-pointer hover:opacity-90 transition">
                {isUploading ? (
                  <>
                    <Upload className="h-3.5 w-3.5 animate-bounce" />
                    <span>Đang tải ảnh...</span>
                  </>
                ) : (
                  <>
                    <ImagePlus className="h-3.5 w-3.5" />
                    <span>Tải ảnh GPKD lên</span>
                  </>
                )}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleUploadLicense}
                  disabled={isUploading}
                  className="hidden"
                />
              </label>
            </div>

            <input
              id="kyc-license-url"
              type="url"
              value={businessLicenseUrl}
              onChange={(e) => setBusinessLicenseUrl(e.target.value)}
              placeholder="https://res.cloudinary.com/... hoặc dán URL ảnh GPKD"
              className="block w-full px-3.5 py-2.5 text-sm rounded-xl border border-outline bg-surface text-ink focus:border-primary outline-none"
            />

            {businessLicenseUrl && /^https?:\/\/.+/i.test(businessLicenseUrl) && (
              <div className="w-48 rounded-xl overflow-hidden border border-hairline bg-surface-low">
                <AppImage
                  src={businessLicenseUrl}
                  alt="Ảnh Giấy phép kinh doanh"
                  containerClassName="aspect-[4/3] w-full"
                />
              </div>
            )}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={submitMutation.isPending || isUploading}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-white text-sm font-semibold transition disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              <span>
                {submitMutation.isPending
                  ? 'Đang gửi hồ sơ...'
                  : 'Gửi hồ sơ đăng ký'}
              </span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
