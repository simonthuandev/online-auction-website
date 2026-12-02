import React, { useState } from 'react';
import { toast } from 'sonner';
import type { User, UserRole } from '@/contracts/api.generated';
import { ApiError } from '@/api/client';
import { getRoleLabel, StatusBadge } from '@/components/common';
import { useUpdateUserRole } from '../hooks/useAdmin';
import { AlertCircle, CheckCircle2, Info, UserCog } from 'lucide-react';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ROLE_OPTIONS: UserRole[] = ['USER', 'SELLER', 'ADMIN'];

export const UserRolePanel: React.FC = () => {
  const [userIdInput, setUserIdInput] = useState('');
  const [selectedRole, setSelectedRole] = useState<UserRole>('SELLER');
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [updatedUser, setUpdatedUser] = useState<User | null>(null);

  const updateRoleMutation = useUpdateUserRole();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedId = userIdInput.trim();

    if (!UUID_REGEX.test(trimmedId)) {
      setSubmitError('Vui lòng nhập đúng định dạng mã người dùng (UUID).');
      return;
    }

    setSubmitError(null);
    try {
      const result = await updateRoleMutation.mutateAsync({
        userId: trimmedId,
        role: selectedRole,
      });
      setUpdatedUser(result);
      toast.success(
        `Đã cập nhật vai trò thành "${getRoleLabel(result.role)}".`
      );
    } catch (err: unknown) {
      const status = err instanceof ApiError ? err.statusCode : undefined;
      const msg =
        status === 404
          ? 'Không tìm thấy người dùng với mã ID này.'
          : err instanceof Error
            ? err.message
            : 'Không thể cập nhật vai trò người dùng. Vui lòng thử lại.';
      setSubmitError(msg);
      toast.error(msg);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="border-b border-hairline pb-5 space-y-1">
        <h1 className="text-2xl font-bold tracking-[-0.02em] text-ink">
          Phân quyền người dùng
        </h1>
        <p className="text-xs sm:text-sm text-muted">
          Cấp hoặc điều chỉnh vai trò tài khoản theo mã người dùng (UUID)
        </p>
      </div>

      {/* Form Card */}
      <section className="bg-surface border border-hairline rounded-lg p-5 sm:p-6 max-w-2xl space-y-5">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="admin-role-user-id"
              className="block text-xs font-semibold text-ink"
            >
              Mã người dùng (User ID — UUID){' '}
              <span className="text-vermilion">*</span>
            </label>
            <input
              id="admin-role-user-id"
              type="text"
              value={userIdInput}
              onChange={(e) => setUserIdInput(e.target.value)}
              placeholder="Ví dụ: 550e8400-e29b-41d4-a716-446655440000"
              disabled={updateRoleMutation.isPending}
              required
              className="num w-full h-10 px-3 rounded-lg bg-canvas border border-hairline text-sm text-ink placeholder:text-muted focus:outline-hidden focus:border-ink transition-colors"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="admin-role-select"
              className="block text-xs font-semibold text-ink"
            >
              Vai trò mới
            </label>
            <select
              id="admin-role-select"
              value={selectedRole}
              onChange={(e) => setSelectedRole(e.target.value as UserRole)}
              disabled={updateRoleMutation.isPending}
              className="w-full h-10 px-3 rounded-lg bg-canvas border border-hairline text-sm text-ink focus:outline-hidden focus:border-ink transition-colors"
            >
              {ROLE_OPTIONS.map((role) => (
                <option key={role} value={role}>
                  {getRoleLabel(role)}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-stone/60 border border-hairline text-xs text-muted leading-relaxed">
            <Info className="h-4 w-4 text-ink shrink-0 mt-0.5 stroke-[1.5]" />
            <span>
              Quyền hạn mới sẽ có hiệu lực khi người dùng làm mới phiên đăng nhập
              hoặc đăng nhập lại. Hãy kiểm tra kỹ trước khi cấp quyền Quản trị viên.
            </span>
          </div>

          {submitError && (
            <div
              className="flex items-start gap-2.5 p-3.5 rounded-lg bg-vermilion/10 border border-vermilion/25 text-xs sm:text-sm text-vermilion"
              role="alert"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 stroke-[1.5]" />
              <span>{submitError}</span>
            </div>
          )}

          <div className="pt-1">
            <button
              type="submit"
              disabled={updateRoleMutation.isPending}
              className="inline-flex items-center gap-2 h-10 px-5 rounded-lg bg-ink hover:bg-ink/90 text-white text-xs sm:text-sm font-semibold disabled:opacity-50 transition-colors"
            >
              <UserCog className="h-4 w-4 stroke-[1.5]" />
              <span>
                {updateRoleMutation.isPending
                  ? 'Đang cập nhật...'
                  : 'Cập nhật vai trò'}
              </span>
            </button>
          </div>
        </form>
      </section>

      {/* Updated User Confirmation */}
      {updatedUser && (
        <section
          className="bg-emerald/10 border border-emerald/25 rounded-lg p-5 max-w-2xl space-y-3"
          role="status"
        >
          <div className="flex items-center gap-2 text-emerald font-semibold text-sm">
            <CheckCircle2 className="h-4 w-4 shrink-0 stroke-[1.5]" />
            <span>Cập nhật phân quyền thành công</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
            <div>
              <span className="text-xs text-muted block">Người dùng</span>
              <span className="font-semibold text-ink">
                {updatedUser.name ?? 'Người dùng'}
              </span>
              {updatedUser.email && (
                <span className="block text-xs text-muted">
                  {updatedUser.email}
                </span>
              )}
            </div>

            <div>
              <span className="text-xs text-muted block">Vai trò hiện tại</span>
              <div className="pt-1">
                <StatusBadge domain="role" status={updatedUser.role} />
              </div>
            </div>

            <div className="sm:col-span-2">
              <span className="text-xs text-muted block">Mã người dùng</span>
              <span className="num text-xs text-ink break-all">
                {updatedUser.id}
              </span>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
