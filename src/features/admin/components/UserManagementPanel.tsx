import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import type { AdminUser } from '@/api/admin.api';
import { ApiError } from '@/api/client';
import type { UserRole } from '@/contracts/api.generated';
import { useAppSelector } from '@/store';
import { formatLocalTime } from '@/lib/time';
import {
  AppImage,
  AppSelect,
  EmptyState,
  ErrorState,
  SkeletonTableRow,
  StatusBadge,
  getRoleLabel,
} from '@/components/common';
import {
  useAdminUsers,
  useUpdateUserRole,
  useUpdateUserStatus,
} from '../hooks/useAdmin';
import {
  AlertCircle,
  Ban,
  ChevronLeft,
  ChevronRight,
  Copy,
  MailCheck,
  MailWarning,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';

const ROLE_FILTER_OPTIONS = [
  { value: '', label: 'Tất cả vai trò' },
  { value: 'USER', label: getRoleLabel('USER') },
  { value: 'SELLER', label: getRoleLabel('SELLER') },
  { value: 'ADMIN', label: getRoleLabel('ADMIN') },
];

const ACTIVE_FILTER_OPTIONS = [
  { value: '', label: 'Tất cả trạng thái' },
  { value: 'true', label: 'Đang hoạt động' },
  { value: 'false', label: 'Đã khóa' },
];

const EMAIL_VERIFIED_FILTER_OPTIONS = [
  { value: '', label: 'Tất cả email' },
  { value: 'true', label: 'Đã xác thực email' },
  { value: 'false', label: 'Chưa xác thực email' },
];

const ROW_ROLE_OPTIONS = (['USER', 'SELLER', 'ADMIN'] as UserRole[]).map(
  (role) => ({
    value: role,
    label: getRoleLabel(role),
  })
);

function getAdminErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError && err.message) return err.message;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export const UserManagementPanel: React.FC = () => {
  const currentUser = useAppSelector((state) => state.auth.user);
  const [searchParams] = useSearchParams();
  const urlSearch = (searchParams.get('search') ?? '').trim();

  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [searchInput, setSearchInput] = useState(urlSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(urlSearch);
  const [prevUrlSearch, setPrevUrlSearch] = useState(urlSearch);
  const [roleFilter, setRoleFilter] = useState<UserRole | ''>('');
  const [activeFilter, setActiveFilter] = useState<'true' | 'false' | ''>('');
  const [verifiedFilter, setVerifiedFilter] = useState<'true' | 'false' | ''>('');

  if (urlSearch !== prevUrlSearch) {
    setPrevUrlSearch(urlSearch);
    setSearchInput(urlSearch);
    setDebouncedSearch(urlSearch);
    setPage(1);
  }

  const [pendingRoleChange, setPendingRoleChange] = useState<{
    user: AdminUser;
    nextRole: UserRole;
  } | null>(null);
  const [pendingStatusChange, setPendingStatusChange] = useState<{
    user: AdminUser;
    nextActive: boolean;
  } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      const next = searchInput.trim();
      setDebouncedSearch((prev) => {
        if (prev !== next) {
          setPage(1);
        }
        return next;
      });
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const {
    data: userPage,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useAdminUsers({
    page,
    pageSize,
    search: debouncedSearch || undefined,
    role: roleFilter || undefined,
    isActive: activeFilter || undefined,
    isEmailVerified: verifiedFilter || undefined,
  });

  const updateRoleMutation = useUpdateUserRole();
  const updateStatusMutation = useUpdateUserStatus();

  const users = userPage?.items ?? [];
  const total = userPage?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = Math.min(page, totalPages);
  const hasActiveFilters = Boolean(
    debouncedSearch || roleFilter || activeFilter || verifiedFilter
  );

  const isActionPending =
    updateRoleMutation.isPending || updateStatusMutation.isPending;

  useEffect(() => {
    if (!pendingRoleChange && !pendingStatusChange) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isActionPending) {
        setPendingRoleChange(null);
        setPendingStatusChange(null);
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [pendingRoleChange, pendingStatusChange, isActionPending]);

  const handleCopyId = useCallback(async (userId: string) => {
    try {
      await navigator.clipboard.writeText(userId);
      toast.success('Đã sao chép mã người dùng.');
    } catch {
      toast.error('Không thể sao chép mã người dùng.');
    }
  }, []);

  const handleResetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setRoleFilter('');
    setActiveFilter('');
    setVerifiedFilter('');
    setPage(1);
  };

  const handleConfirmRoleChange = async () => {
    if (!pendingRoleChange) return;
    setActionError(null);
    const { user, nextRole } = pendingRoleChange;

    try {
      await updateRoleMutation.mutateAsync({
        userId: user.id,
        role: nextRole,
      });
      setPendingRoleChange(null);
      toast.success(
        `Đã chuyển vai trò của "${user.name}" sang ${getRoleLabel(nextRole)}.`
      );
    } catch (err: unknown) {
      const status = err instanceof ApiError ? err.statusCode : undefined;
      const msg =
        status === 409
          ? 'Không thể hạ quyền tài khoản của chính bạn hoặc Quản trị viên hoạt động cuối cùng.'
          : getAdminErrorMessage(
              err,
              'Không thể cập nhật vai trò người dùng. Vui lòng thử lại.'
            );
      setActionError(msg);
      toast.error(msg);
    }
  };

  const handleConfirmStatusChange = async () => {
    if (!pendingStatusChange) return;
    setActionError(null);
    const { user, nextActive } = pendingStatusChange;

    try {
      await updateStatusMutation.mutateAsync({
        userId: user.id,
        isActive: nextActive,
      });
      setPendingStatusChange(null);
      toast.success(
        nextActive
          ? `Đã mở khóa tài khoản "${user.name}".`
          : `Đã khóa tài khoản "${user.name}" và thu hồi phiên đăng nhập.`
      );
    } catch (err: unknown) {
      const status = err instanceof ApiError ? err.statusCode : undefined;
      const msg =
        status === 409
          ? 'Không thể khóa tài khoản của chính bạn hoặc Quản trị viên hoạt động cuối cùng.'
          : getAdminErrorMessage(
              err,
              'Không thể cập nhật trạng thái tài khoản. Vui lòng thử lại.'
            );
      setActionError(msg);
      toast.error(msg);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-5">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-[-0.02em] text-ink">
            Quản lý người dùng
          </h1>
          <p className="text-xs sm:text-sm text-muted">
            Tìm kiếm, lọc theo trạng thái tài khoản, phân quyền vai trò và
            khóa/mở khóa người dùng.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg border border-hairline bg-surface hover:border-ink text-xs font-medium text-ink disabled:opacity-60 transition-colors"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 stroke-[1.5] ${isFetching ? 'animate-spin' : ''}`}
          />
          <span>Làm mới</span>
        </button>
      </div>

      {/* Filter Toolbar */}
      <section className="bg-surface border border-hairline rounded-lg p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="relative md:col-span-5">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted pointer-events-none stroke-[1.5]" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Tìm theo tên, email hoặc User ID (UUID)..."
              aria-label="Tìm kiếm người dùng"
              className="block w-full h-10 pl-9 pr-9 rounded-lg border border-hairline bg-canvas text-sm text-ink placeholder:text-muted focus:bg-surface focus:border-ink outline-none transition-colors"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setDebouncedSearch('');
                  setPage(1);
                }}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink transition-colors"
              >
                <X className="h-4 w-4 stroke-[1.5]" />
              </button>
            )}
          </div>

          <div className="md:col-span-2">
            <AppSelect
              value={roleFilter}
              onChange={(val) => {
                setRoleFilter(val as UserRole | '');
                setPage(1);
              }}
              options={ROLE_FILTER_OPTIONS}
              ariaLabel="Lọc theo vai trò"
              triggerClassName="h-10 bg-surface"
            />
          </div>

          <div className="md:col-span-2">
            <AppSelect
              value={activeFilter}
              onChange={(val) => {
                setActiveFilter(val as 'true' | 'false' | '');
                setPage(1);
              }}
              options={ACTIVE_FILTER_OPTIONS}
              ariaLabel="Lọc theo trạng thái hoạt động"
              triggerClassName="h-10 bg-surface"
            />
          </div>

          <div className="md:col-span-3">
            <AppSelect
              value={verifiedFilter}
              onChange={(val) => {
                setVerifiedFilter(val as 'true' | 'false' | '');
                setPage(1);
              }}
              options={EMAIL_VERIFIED_FILTER_OPTIONS}
              ariaLabel="Lọc theo trạng thái xác thực email"
              triggerClassName="h-10 bg-surface"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
          {!isLoading && !isError ? (
            <span className="text-muted">
              Tìm thấy{' '}
              <span className="num font-semibold text-ink">{total}</span> người
              dùng
            </span>
          ) : (
            <span />
          )}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="font-semibold text-primary hover:underline"
            >
              Xóa bộ lọc
            </button>
          )}
        </div>
      </section>

      {/* Users Table / List */}
      {isLoading ? (
        <div className="bg-surface border border-hairline rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-low border-b border-hairline text-xs sm:text-sm font-bold text-muted">
                  <th className="py-3.5 px-5">Người dùng</th>
                  <th className="py-3.5 px-4">Trạng thái</th>
                  <th className="py-3.5 px-4">Ngày tham gia</th>
                  <th className="py-3.5 px-5 text-right">Phân quyền & Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: 5 }).map((_, idx) => (
                  <SkeletonTableRow key={idx} columns={4} />
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : isError ? (
        <ErrorState
          title="Không thể tải danh sách người dùng"
          error={error}
          onRetry={() => void refetch()}
        />
      ) : users.length === 0 ? (
        <EmptyState
          title={
            hasActiveFilters
              ? 'Không tìm thấy người dùng phù hợp'
              : 'Chưa có người dùng nào'
          }
          description={
            hasActiveFilters
              ? 'Hãy thử thay đổi từ khóa tìm kiếm hoặc điều kiện lọc.'
              : 'Danh sách tài khoản trên hệ thống đang trống.'
          }
          actionText={hasActiveFilters ? 'Xóa bộ lọc' : undefined}
          onAction={hasActiveFilters ? handleResetFilters : undefined}
        />
      ) : (
        <div className="space-y-4">
          <div
            className={`bg-surface border border-hairline rounded-2xl shadow-xs divide-y divide-hairline transition-opacity ${
              isFetching ? 'opacity-65' : 'opacity-100'
            }`}
          >
            {users.map((u) => {
              const isSelf = currentUser?.id === u.id;

              return (
                <div
                  key={u.id}
                  className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-surface-low/50 transition-colors"
                >
                  {/* User Identity */}
                  <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                    <AppImage
                      src={u.avatarUrl}
                      alt={u.name}
                      variant="avatar"
                      containerClassName="h-12 w-12 rounded-full border border-outline shrink-0"
                    />

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-base font-bold text-ink truncate">
                          {u.name}
                        </span>
                        {isSelf && (
                          <span className="px-2 py-0.5 rounded-full bg-primary text-white text-xs font-bold">
                            Bạn
                          </span>
                        )}
                        <StatusBadge domain="role" status={u.role} size="sm" />
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-xs font-semibold ${
                            u.isActive
                              ? 'bg-emerald-soft text-emerald-strong border-emerald-border'
                              : 'bg-danger-soft text-danger-strong border-danger-border'
                          }`}
                        >
                          {u.isActive ? 'Đang hoạt động' : 'Đã khóa'}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-muted">
                        <span className="truncate">{u.email}</span>
                        <span className="inline-flex items-center gap-1">
                          <span className="num text-xs">
                            #{u.id.slice(0, 8)}
                          </span>
                          <button
                            type="button"
                            onClick={() => void handleCopyId(u.id)}
                            aria-label={`Sao chép mã người dùng ${u.id}`}
                            className="hover:text-primary transition-colors"
                          >
                            <Copy className="h-3.5 w-3.5 stroke-[1.5]" />
                          </button>
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
                        <span className="px-2.5 py-0.5 rounded-full bg-surface-low border border-hairline text-ink font-semibold">
                          {u.provider === 'GOOGLE' ? 'Google' : 'Email'}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border font-semibold ${
                            u.isEmailVerified
                              ? 'bg-emerald-soft text-emerald-strong border-emerald-border'
                              : 'bg-amber-soft text-amber-strong border-amber-border'
                          }`}
                        >
                          {u.isEmailVerified ? (
                            <>
                              <MailCheck className="h-3.5 w-3.5 stroke-[1.5]" />
                              <span>Đã xác thực email</span>
                            </>
                          ) : (
                            <>
                              <MailWarning className="h-3.5 w-3.5 stroke-[1.5]" />
                              <span>Chưa xác thực email</span>
                            </>
                          )}
                        </span>
                        <span className="text-muted">
                          Tham gia:{' '}
                          <span className="num text-ink font-medium">
                            {formatLocalTime(u.createdAt)}
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Row Actions */}
                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-hairline">
                    <div className="w-44">
                      <AppSelect
                        value={u.role}
                        onChange={(val) => {
                          const nextRole = val as UserRole;
                          if (nextRole !== u.role) {
                            setActionError(null);
                            setPendingRoleChange({ user: u, nextRole });
                          }
                        }}
                        options={ROW_ROLE_OPTIONS}
                        disabled={isSelf || isActionPending}
                        ariaLabel={`Vai trò của ${u.name}`}
                        triggerClassName="h-10 bg-surface text-xs sm:text-sm"
                      />
                    </div>

                    {u.isActive ? (
                      <button
                        type="button"
                        disabled={isSelf || isActionPending}
                        title={
                          isSelf
                            ? 'Không thể tự khóa tài khoản của chính mình'
                            : 'Khóa tài khoản người dùng'
                        }
                        onClick={() => {
                          setActionError(null);
                          setPendingStatusChange({ user: u, nextActive: false });
                        }}
                        className="h-10 px-3.5 rounded-xl border border-danger-border bg-surface hover:bg-danger-soft text-xs sm:text-sm font-semibold text-danger-strong inline-flex items-center gap-1.5 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <Ban className="h-4 w-4 stroke-[1.75]" />
                        <span>Khóa</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isSelf || isActionPending}
                        onClick={() => {
                          setActionError(null);
                          setPendingStatusChange({ user: u, nextActive: true });
                        }}
                        className="h-10 px-3.5 rounded-xl border border-emerald-border bg-surface hover:bg-emerald-soft text-xs sm:text-sm font-semibold text-emerald-strong inline-flex items-center gap-1.5 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <ShieldCheck className="h-4 w-4 stroke-[1.75]" />
                        <span>Mở khóa</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-hairline">
              <p className="text-xs text-muted">
                Trang{' '}
                <span className="num font-semibold text-ink">
                  {currentPage}
                </span>{' '}
                /{' '}
                <span className="num font-semibold text-ink">{totalPages}</span>{' '}
                (<span className="num">{total}</span> người dùng)
              </p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage(currentPage - 1)}
                  disabled={currentPage <= 1 || isFetching}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-hairline bg-surface text-xs font-medium text-ink hover:border-ink disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft className="h-4 w-4 stroke-[1.5]" />
                  Trước
                </button>
                <button
                  type="button"
                  onClick={() => setPage(currentPage + 1)}
                  disabled={currentPage >= totalPages || isFetching}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-hairline bg-surface text-xs font-medium text-ink hover:border-ink disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Sau
                  <ChevronRight className="h-4 w-4 stroke-[1.5]" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Role Change Confirmation Modal */}
      {pendingRoleChange && (
        <div
          className="fixed inset-0 z-50 bg-ink/45 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-role-confirm-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isActionPending) {
              setPendingRoleChange(null);
            }
          }}
        >
          <div className="w-full max-w-md bg-surface border border-hairline rounded-2xl shadow-xl p-6 space-y-4">
            <h2
              id="admin-role-confirm-title"
              className="text-lg font-bold text-ink"
            >
              Xác nhận thay đổi vai trò
            </h2>

            <div className="p-4 rounded-xl bg-surface-low border border-hairline space-y-2 text-xs sm:text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-muted">Người dùng:</span>
                <span className="font-semibold text-ink">
                  {pendingRoleChange.user.name}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted">Email:</span>
                <span className="text-ink">{pendingRoleChange.user.email}</span>
              </div>
              <div className="flex justify-between gap-2 pt-2 border-t border-hairline">
                <span className="text-muted">Thay đổi:</span>
                <span className="font-bold text-primary">
                  {getRoleLabel(pendingRoleChange.user.role)} →{' '}
                  {getRoleLabel(pendingRoleChange.nextRole)}
                </span>
              </div>
            </div>

            {pendingRoleChange.nextRole === 'ADMIN' && (
              <div className="p-4 rounded-xl bg-amber-soft border border-amber-border text-xs sm:text-sm text-ink leading-relaxed">
                Lưu ý: Tài khoản <strong>Quản trị viên</strong> có toàn quyền
                quản lý danh mục, xác nhận thu tiền COD và quản trị tài khoản
                khác.
              </div>
            )}

            <p className="text-xs sm:text-sm text-muted leading-relaxed">
              Quyền hạn mới sẽ có hiệu lực ngay khi người dùng làm mới phiên
              đăng nhập hoặc đăng nhập lại.
            </p>

            {actionError && (
              <div
                className="flex items-start gap-2 p-3.5 rounded-xl bg-danger-soft border border-danger-border text-xs sm:text-sm text-danger-strong"
                role="alert"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 stroke-[1.75]" />
                <span>{actionError}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setPendingRoleChange(null)}
                disabled={isActionPending}
                className="h-10 px-4 rounded-xl border border-outline bg-surface hover:border-primary text-sm font-semibold text-ink disabled:opacity-50 transition-colors"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmRoleChange()}
                disabled={isActionPending}
                className="h-10 px-5 rounded-xl bg-primary hover:bg-primary-hover text-white text-sm font-bold disabled:opacity-50 transition-colors"
              >
                {updateRoleMutation.isPending
                  ? 'Đang cập nhật...'
                  : 'Xác nhận đổi vai trò'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Ban / Unban Confirmation Modal */}
      {pendingStatusChange && (
        <div
          className="fixed inset-0 z-50 bg-ink/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="admin-status-confirm-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !isActionPending) {
              setPendingStatusChange(null);
            }
          }}
        >
          <div className="w-full max-w-md bg-surface border border-hairline rounded-2xl shadow-xl p-6 space-y-4">
            <h2
              id="admin-status-confirm-title"
              className="text-lg font-bold text-ink"
            >
              {pendingStatusChange.nextActive
                ? 'Xác nhận mở khóa tài khoản'
                : 'Xác nhận khóa tài khoản'}
            </h2>

            <div className="p-4 rounded-xl bg-surface-low border border-hairline space-y-2 text-xs sm:text-sm">
              <div className="flex justify-between gap-2">
                <span className="text-muted">Người dùng:</span>
                <span className="font-semibold text-ink">
                  {pendingStatusChange.user.name}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted">Email:</span>
                <span className="text-ink">
                  {pendingStatusChange.user.email}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-muted">Vai trò hiện tại:</span>
                <span className="font-semibold text-ink">
                  {getRoleLabel(pendingStatusChange.user.role)}
                </span>
              </div>
            </div>

            {pendingStatusChange.nextActive ? (
              <p className="text-sm text-muted leading-relaxed">
                Tài khoản sẽ được kích hoạt trở lại để đăng nhập và tham gia
                sàn đấu giá.
              </p>
            ) : (
              <div className="p-4 rounded-xl bg-danger-soft border border-danger-border text-xs sm:text-sm text-ink leading-relaxed">
                Khi khóa tài khoản, hệ thống sẽ{' '}
                <strong>thu hồi toàn bộ phiên đăng nhập hiện tại</strong> của
                người dùng và chặn đăng nhập mới cho đến khi được mở khóa.
              </div>
            )}

            {actionError && (
              <div
                className="flex items-start gap-2 p-3.5 rounded-xl bg-danger-soft border border-danger-border text-xs sm:text-sm text-danger-strong"
                role="alert"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 stroke-[1.75]" />
                <span>{actionError}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setPendingStatusChange(null)}
                disabled={isActionPending}
                className="h-10 px-4 rounded-xl border border-outline bg-surface hover:border-primary text-sm font-semibold text-ink disabled:opacity-50 transition-colors"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmStatusChange()}
                disabled={isActionPending}
                className={`h-10 px-5 rounded-xl text-white text-sm font-bold disabled:opacity-50 transition-colors ${
                  pendingStatusChange.nextActive
                    ? 'bg-emerald-strong hover:bg-emerald-strong/90'
                    : 'bg-danger-strong hover:bg-danger-strong/90'
                }`}
              >
                {updateStatusMutation.isPending
                  ? 'Đang xử lý...'
                  : pendingStatusChange.nextActive
                    ? 'Xác nhận mở khóa'
                    : 'Xác nhận khóa tài khoản'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
