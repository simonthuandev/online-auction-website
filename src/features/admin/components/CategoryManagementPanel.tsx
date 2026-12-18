import React, { useMemo, useState } from 'react';
import { toast } from 'sonner';
import type { Category } from '@/contracts/api.generated';
import { ApiError } from '@/api/client';
import {
  EmptyState,
  ErrorState,
  SkeletonTableRow,
} from '@/components/common';
import {
  useAdminCategories,
  useCreateCategory,
  useDeleteCategory,
  useUpdateCategory,
} from '../hooks/useAdmin';
import {
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';

const PAGE_SIZE = 20;

export const CategoryManagementPanel: React.FC = () => {
  const [page, setPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [descInput, setDescInput] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const [deletingCategory, setDeletingCategory] = useState<Category | null>(
    null
  );
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const {
    data: categoryPage,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  } = useAdminCategories({ page, pageSize: PAGE_SIZE });

  const createMutation = useCreateCategory();
  const updateMutation = useUpdateCategory();
  const deleteMutation = useDeleteCategory();

  const categories = useMemo(
    () => categoryPage?.items ?? [],
    [categoryPage?.items]
  );
  const total = categoryPage?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter((cat) => {
      const name = (cat.name ?? '').toLowerCase();
      const desc = (cat.description ?? '').toLowerCase();
      return name.includes(q) || desc.includes(q) || cat.id.toLowerCase().includes(q);
    });
  }, [categories, searchQuery]);

  const openCreateModal = () => {
    setEditingCategory(null);
    setNameInput('');
    setDescInput('');
    setFormError(null);
    setFormModalOpen(true);
  };

  const openEditModal = (category: Category) => {
    setEditingCategory(category);
    setNameInput(category.name ?? '');
    setDescInput(category.description ?? '');
    setFormError(null);
    setFormModalOpen(true);
  };

  const closeFormModal = () => {
    if (createMutation.isPending || updateMutation.isPending) return;
    setFormModalOpen(false);
    setEditingCategory(null);
    setFormError(null);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = nameInput.trim();
    if (!trimmedName) {
      setFormError('Vui lòng nhập tên danh mục.');
      return;
    }

    setFormError(null);
    const trimmedDesc = descInput.trim();

    try {
      if (editingCategory) {
        await updateMutation.mutateAsync({
          id: editingCategory.id,
          payload: {
            name: trimmedName,
            description: trimmedDesc,
          },
        });
        toast.success('Đã cập nhật danh mục thành công.');
      } else {
        await createMutation.mutateAsync({
          name: trimmedName,
          description: trimmedDesc || undefined,
        });
        toast.success('Đã tạo danh mục mới thành công.');
      }
      setFormModalOpen(false);
      setEditingCategory(null);
    } catch (err: unknown) {
      const status = err instanceof ApiError ? err.statusCode : undefined;
      const msg =
        status === 409
          ? 'Tên danh mục đã tồn tại trong hệ thống.'
          : err instanceof Error
            ? err.message
            : 'Không thể lưu danh mục. Vui lòng thử lại.';
      setFormError(msg);
      toast.error(msg);
    }
  };

  const openDeleteModal = (category: Category) => {
    setDeletingCategory(category);
    setDeleteError(null);
  };

  const closeDeleteModal = () => {
    if (deleteMutation.isPending) return;
    setDeletingCategory(null);
    setDeleteError(null);
  };

  const handleConfirmDelete = async () => {
    if (!deletingCategory) return;
    setDeleteError(null);

    try {
      await deleteMutation.mutateAsync(deletingCategory.id);
      toast.success(`Đã xóa danh mục "${deletingCategory.name ?? ''}".`);
      setDeletingCategory(null);
    } catch (err: unknown) {
      const status = err instanceof ApiError ? err.statusCode : undefined;
      const msg =
        status === 409
          ? 'Danh mục đang có sản phẩm sử dụng, không thể xóa.'
          : err instanceof Error
            ? err.message
            : 'Không thể xóa danh mục. Vui lòng thử lại.';
      setDeleteError(msg);
      toast.error(msg);
    }
  };

  const isSubmitting = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-hairline pb-5">
        <div className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-ink">
            Quản lý danh mục
          </h1>
          <p className="text-sm text-muted">
            Tạo mới, chỉnh sửa hoặc xóa các danh mục sản phẩm đấu giá trên sàn
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl border border-outline bg-surface text-xs sm:text-sm font-semibold text-ink hover:border-primary disabled:opacity-60 transition-colors"
          >
            <RefreshCw
              className={`h-4 w-4 stroke-[1.75] ${isFetching ? 'animate-spin' : ''}`}
            />
            Làm mới
          </button>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs sm:text-sm font-bold transition-colors shadow-xs"
          >
            <Plus className="h-4 w-4 stroke-[2]" />
            Thêm danh mục
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted stroke-[1.75]" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Tìm theo tên hoặc mô tả danh mục..."
          aria-label="Tìm danh mục"
          className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-surface border border-hairline text-sm text-ink placeholder:text-subtle focus:outline-hidden focus:border-primary transition-colors"
        />
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="bg-surface border border-hairline rounded-lg overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-stone border-b border-hairline text-xs font-semibold text-muted">
                <th className="py-3 px-4">Tên danh mục</th>
                <th className="py-3 px-4">Mô tả</th>
                <th className="py-3 px-4">Mã danh mục</th>
                <th className="py-3 px-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 4 }).map((_, index) => (
                <SkeletonTableRow key={index} columns={4} />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Error */}
      {!isLoading && isError && (
        <ErrorState
          title="Không thể tải danh sách danh mục"
          error={error}
          onRetry={() => void refetch()}
        />
      )}

      {/* Empty */}
      {!isLoading && !isError && filteredCategories.length === 0 && (
        <EmptyState
          title={
            searchQuery.trim()
              ? 'Không tìm thấy danh mục phù hợp'
              : 'Chưa có danh mục nào'
          }
          description={
            searchQuery.trim()
              ? 'Thử thay đổi từ khóa tìm kiếm hoặc tạo danh mục mới.'
              : 'Bấm "Thêm danh mục" để tạo danh mục đầu tiên.'
          }
          actionText={searchQuery.trim() ? 'Xóa bộ lọc' : 'Thêm danh mục'}
          onAction={() => {
            if (searchQuery.trim()) {
              setSearchQuery('');
            } else {
              openCreateModal();
            }
          }}
        />
      )}

      {/* Table */}
      {!isLoading && !isError && filteredCategories.length > 0 && (
        <div className="space-y-4">
          <div
            className={`bg-surface border border-hairline rounded-2xl shadow-xs overflow-hidden transition-opacity ${
              isFetching ? 'opacity-65' : 'opacity-100'
            }`}
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-surface-low border-b border-hairline text-xs sm:text-sm font-bold text-muted">
                    <th className="py-3.5 px-5">Tên danh mục</th>
                    <th className="py-3.5 px-4">Mô tả</th>
                    <th className="py-3.5 px-4">Mã danh mục</th>
                    <th className="py-3.5 px-5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {filteredCategories.map((cat) => (
                    <tr
                      key={cat.id}
                      className="hover:bg-surface-low/50 transition-colors"
                    >
                      <td className="py-4 px-5 text-sm sm:text-base font-bold text-ink whitespace-nowrap">
                        {cat.name ?? 'Chưa đặt tên'}
                      </td>
                      <td className="py-4 px-4 text-sm text-muted max-w-md">
                        {cat.description || 'Chưa có mô tả'}
                      </td>
                      <td className="py-4 px-4">
                        <span className="num text-xs text-muted">
                          {cat.id}
                        </span>
                      </td>
                      <td className="py-4 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(cat)}
                            className="inline-flex items-center gap-1 h-9 px-3 rounded-lg border border-outline bg-surface hover:border-primary text-xs sm:text-sm font-semibold text-ink transition-colors"
                          >
                            <Pencil className="h-3.5 w-3.5 stroke-[1.75]" />
                            Sửa
                          </button>
                          <button
                            type="button"
                            onClick={() => openDeleteModal(cat)}
                            className="inline-flex items-center gap-1 h-9 px-3 rounded-lg border border-danger-border bg-surface hover:bg-danger-soft text-xs sm:text-sm font-semibold text-danger-strong transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5 stroke-[1.75]" />
                            Xóa
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <p className="text-xs text-muted">
                Trang <span className="num font-semibold text-ink">{page}</span>{' '}
                / <span className="num font-semibold text-ink">{totalPages}</span>{' '}
                (<span className="num">{total}</span> danh mục)
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-hairline bg-surface text-xs font-medium text-ink hover:border-ink disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft className="h-4 w-4 stroke-[1.5]" />
                  Trước
                </button>
                <button
                  type="button"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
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

      {/* Create / Edit Modal */}
      {formModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-ink/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="category-modal-title"
        >
          <div className="bg-surface border border-hairline rounded-2xl shadow-xl max-w-md w-full p-6 space-y-5">
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-hairline">
              <h2
                id="category-modal-title"
                className="text-lg font-bold text-ink"
              >
                {editingCategory ? 'Chỉnh sửa danh mục' : 'Thêm danh mục mới'}
              </h2>
              <button
                type="button"
                onClick={closeFormModal}
                disabled={isSubmitting}
                aria-label="Đóng hộp thoại"
                className="p-1.5 text-muted hover:text-ink rounded-lg transition-colors"
              >
                <X className="h-4 w-4 stroke-[1.5]" />
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="space-y-4">
              {formError && (
                <div
                  className="p-3.5 rounded-xl bg-danger-soft border border-danger-border text-xs sm:text-sm text-danger-strong"
                  role="alert"
                >
                  {formError}
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="category-name"
                  className="block text-sm font-bold text-ink"
                >
                  Tên danh mục <span className="text-danger-strong">*</span>
                </label>
                <input
                  id="category-name"
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Ví dụ: Đồng hồ cơ cổ điển"
                  disabled={isSubmitting}
                  required
                  className="w-full h-11 px-3.5 rounded-xl bg-surface-low border border-hairline text-sm text-ink placeholder:text-subtle focus:outline-hidden focus:bg-surface focus:border-primary transition-colors"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="category-description"
                  className="block text-sm font-bold text-ink"
                >
                  Mô tả (không bắt buộc)
                </label>
                <textarea
                  id="category-description"
                  rows={3}
                  value={descInput}
                  onChange={(e) => setDescInput(e.target.value)}
                  placeholder="Mô tả ngắn gọn về nhóm sản phẩm..."
                  disabled={isSubmitting}
                  className="w-full p-3.5 rounded-xl bg-surface-low border border-hairline text-sm text-ink placeholder:text-subtle focus:outline-hidden focus:bg-surface focus:border-primary transition-colors"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={closeFormModal}
                  disabled={isSubmitting}
                  className="h-10 px-4 rounded-xl border border-outline bg-surface text-sm font-semibold text-ink hover:border-primary disabled:opacity-50 transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="h-10 px-5 rounded-xl bg-primary hover:bg-primary-hover text-white text-sm font-bold disabled:opacity-50 transition-colors"
                >
                  {isSubmitting
                    ? 'Đang lưu...'
                    : editingCategory
                      ? 'Lưu thay đổi'
                      : 'Tạo danh mục'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingCategory && (
        <div
          className="fixed inset-0 z-50 bg-ink/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-category-title"
        >
          <div className="bg-surface border border-hairline rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4">
            <h2
              id="delete-category-title"
              className="text-lg font-bold text-ink"
            >
              Xác nhận xóa danh mục
            </h2>
            <p className="text-sm text-muted leading-relaxed">
              Bạn có chắc muốn xóa danh mục{' '}
              <strong className="text-ink">
                {deletingCategory.name ?? 'này'}
              </strong>
              ? Lưu ý hệ thống sẽ từ chối nếu danh mục đang được gắn cho sản phẩm.
            </p>

            {deleteError && (
              <div
                className="p-3.5 rounded-xl bg-danger-soft border border-danger-border text-xs sm:text-sm text-danger-strong"
                role="alert"
              >
                {deleteError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={closeDeleteModal}
                disabled={deleteMutation.isPending}
                className="h-10 px-4 rounded-xl border border-outline bg-surface text-sm font-semibold text-ink hover:border-primary disabled:opacity-50 transition-colors"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                disabled={deleteMutation.isPending}
                className="h-10 px-4 rounded-xl bg-danger-strong hover:bg-danger-strong/90 text-white text-sm font-bold disabled:opacity-50 transition-colors"
              >
                {deleteMutation.isPending ? 'Đang xóa...' : 'Xóa danh mục'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
