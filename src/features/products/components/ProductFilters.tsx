import React, { useEffect, useMemo, useState } from 'react';
import type { Category } from '@/contracts/api.generated';
import { AppSelect, getStatusMeta } from '@/components/common';
import type { PublicProductStatus } from '../utils/filterHelpers';
import { PUBLIC_PRODUCT_STATUSES } from '../utils/filterHelpers';
import { Filter, Folder, Search, X } from 'lucide-react';

export interface ProductFiltersProps {
  categories: Category[];
  selectedCategoryId?: string;
  selectedStatus?: PublicProductStatus;
  searchQuery?: string;
  onFilterChange: (filters: {
    categoryId?: string;
    status?: PublicProductStatus;
    search?: string;
  }) => void;
  onResetFilters: () => void;
  isLoadingCategories?: boolean;
}

export const ProductFilters: React.FC<ProductFiltersProps> = ({
  categories,
  selectedCategoryId,
  selectedStatus,
  searchQuery = '',
  onFilterChange,
  onResetFilters,
  isLoadingCategories = false,
}) => {
  const [localSearch, setLocalSearch] = useState(searchQuery);
  const [prevSearchQuery, setPrevSearchQuery] = useState(searchQuery);

  if (searchQuery !== prevSearchQuery) {
    setPrevSearchQuery(searchQuery);
    setLocalSearch(searchQuery);
  }

  useEffect(() => {
    const handler = setTimeout(() => {
      const trimmed = localSearch.trim();
      const currentTrimmed = (searchQuery || '').trim();
      if (trimmed !== currentTrimmed) {
        onFilterChange({
          categoryId: selectedCategoryId,
          status: selectedStatus,
          search: trimmed || undefined,
        });
      }
    }, 350);

    return () => clearTimeout(handler);
  }, [
    localSearch,
    searchQuery,
    selectedCategoryId,
    selectedStatus,
    onFilterChange,
  ]);

  const handleCategoryChange = (val: string) => {
    onFilterChange({
      categoryId: val || undefined,
      status: selectedStatus,
      search: searchQuery || undefined,
    });
  };

  const handleStatusChange = (val: string) => {
    const statusVal = val as PublicProductStatus | '';
    onFilterChange({
      categoryId: selectedCategoryId,
      status: statusVal || undefined,
      search: searchQuery || undefined,
    });
  };

  const categoryOptions = useMemo(
    () => [
      { value: '', label: 'Tất cả danh mục' },
      ...categories.map((cat) => ({
        value: cat.id,
        label: cat.name,
      })),
    ],
    [categories]
  );

  const statusOptions = useMemo(
    () => [
      { value: '', label: 'Tất cả trạng thái' },
      ...PUBLIC_PRODUCT_STATUSES.map((st) => ({
        value: st,
        label: getStatusMeta('product', st).label,
      })),
    ],
    []
  );

  const hasActiveFilters = Boolean(
    selectedCategoryId || selectedStatus || (searchQuery && searchQuery.trim())
  );

  return (
    <div className="bg-surface border border-hairline rounded-lg p-4 sm:p-5 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 items-center">
        {/* Search Input */}
        <div className="relative sm:col-span-2">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-muted">
            <Search className="h-4 w-4 stroke-[1.5]" />
          </div>
          <input
            type="text"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            placeholder="Tìm theo tên hoặc mô tả sản phẩm..."
            className="block w-full h-10 pl-9 pr-9 text-sm rounded-lg border border-hairline bg-canvas text-ink placeholder:text-muted focus:bg-surface focus:border-ink outline-none transition-colors"
            aria-label="Tìm kiếm sản phẩm"
          />
          {localSearch && (
            <button
              type="button"
              onClick={() => {
                setLocalSearch('');
                onFilterChange({
                  categoryId: selectedCategoryId,
                  status: selectedStatus,
                  search: undefined,
                });
              }}
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-muted hover:text-ink transition-colors"
              aria-label="Xóa từ khóa tìm kiếm"
            >
              <X className="h-4 w-4 stroke-[1.5]" />
            </button>
          )}
        </div>

        {/* Category Filter */}
        <AppSelect
          value={selectedCategoryId || ''}
          onChange={handleCategoryChange}
          options={categoryOptions}
          searchable
          placeholder="Tất cả danh mục"
          searchPlaceholder="Tìm danh mục..."
          emptyMessage="Không tìm thấy danh mục phù hợp."
          disabled={isLoadingCategories}
          prefixIcon={<Folder className="h-4 w-4 stroke-[1.5]" />}
          ariaLabel="Lọc theo danh mục"
          triggerClassName="h-10 bg-surface"
        />

        {/* Status Filter (Excludes DRAFT) */}
        <AppSelect
          value={selectedStatus || ''}
          onChange={handleStatusChange}
          options={statusOptions}
          placeholder="Tất cả trạng thái"
          prefixIcon={<Filter className="h-4 w-4 stroke-[1.5]" />}
          ariaLabel="Lọc theo trạng thái"
          triggerClassName="h-10 bg-surface"
        />
      </div>

      {/* Active Filter Pills and Reset Button */}
      {hasActiveFilters && (
        <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-hairline text-xs">
          <span className="text-muted font-medium">Đang lọc:</span>

          {searchQuery && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-stone text-ink rounded-lg font-medium border border-hairline">
              <span>Từ khóa: &ldquo;{searchQuery}&rdquo;</span>
              <button
                type="button"
                onClick={() => {
                  setLocalSearch('');
                  onFilterChange({
                    categoryId: selectedCategoryId,
                    status: selectedStatus,
                    search: undefined,
                  });
                }}
                className="text-muted hover:text-ink"
                aria-label="Bỏ lọc từ khóa"
              >
                <X className="h-3 w-3 stroke-[1.5]" />
              </button>
            </span>
          )}

          {selectedCategoryId && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-stone text-ink rounded-lg font-medium border border-hairline">
              <span>
                Danh mục:{' '}
                {categories.find((c) => c.id === selectedCategoryId)?.name ||
                  'Đã chọn'}
              </span>
              <button
                type="button"
                onClick={() =>
                  onFilterChange({
                    categoryId: undefined,
                    status: selectedStatus,
                    search: searchQuery || undefined,
                  })
                }
                className="text-muted hover:text-ink"
                aria-label="Bỏ lọc danh mục"
              >
                <X className="h-3 w-3 stroke-[1.5]" />
              </button>
            </span>
          )}

          {selectedStatus && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-stone text-ink rounded-lg font-medium border border-hairline">
              <span>Trạng thái: {getStatusMeta('product', selectedStatus).label}</span>
              <button
                type="button"
                onClick={() =>
                  onFilterChange({
                    categoryId: selectedCategoryId,
                    status: undefined,
                    search: searchQuery || undefined,
                  })
                }
                className="text-muted hover:text-ink"
                aria-label="Bỏ lọc trạng thái"
              >
                <X className="h-3 w-3 stroke-[1.5]" />
              </button>
            </span>
          )}

          <button
            type="button"
            onClick={onResetFilters}
            className="ml-auto text-xs font-semibold text-vermilion hover:underline"
          >
            Đặt lại bộ lọc
          </button>
        </div>
      )}
    </div>
  );
};
