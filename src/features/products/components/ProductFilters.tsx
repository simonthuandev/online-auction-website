import React, { useEffect, useState } from 'react';
import type { Category } from '@/contracts/api.generated';
import { getStatusMeta } from '@/components/common';
import type { PublicProductStatus } from '../utils/filterHelpers';
import { PUBLIC_PRODUCT_STATUSES } from '../utils/filterHelpers';
import { ChevronDown, Filter, Folder, Search, X } from 'lucide-react';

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

  const handleCategoryChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    onFilterChange({
      categoryId: val || undefined,
      status: selectedStatus,
      search: searchQuery || undefined,
    });
  };

  const handleStatusChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value as PublicProductStatus | '';
    onFilterChange({
      categoryId: selectedCategoryId,
      status: val || undefined,
      search: searchQuery || undefined,
    });
  };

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
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-muted">
            <Folder className="h-4 w-4 stroke-[1.5]" />
          </div>
          <select
            value={selectedCategoryId || ''}
            onChange={handleCategoryChange}
            disabled={isLoadingCategories}
            className="block w-full h-10 pl-9 pr-9 text-sm rounded-lg border border-hairline bg-surface text-ink focus:border-ink outline-none transition-colors appearance-none cursor-pointer disabled:bg-stone"
            aria-label="Lọc theo danh mục"
          >
            <option value="">Tất cả danh mục</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
          <ChevronDown className="h-4 w-4 text-muted stroke-[1.5] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>

        {/* Status Filter (Excludes DRAFT) */}
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-muted">
            <Filter className="h-4 w-4 stroke-[1.5]" />
          </div>
          <select
            value={selectedStatus || ''}
            onChange={handleStatusChange}
            className="block w-full h-10 pl-9 pr-9 text-sm rounded-lg border border-hairline bg-surface text-ink focus:border-ink outline-none transition-colors appearance-none cursor-pointer"
            aria-label="Lọc theo trạng thái"
          >
            <option value="">Tất cả trạng thái</option>
            {PUBLIC_PRODUCT_STATUSES.map((st) => (
              <option key={st} value={st}>
                {getStatusMeta('product', st).label}
              </option>
            ))}
          </select>
          <ChevronDown className="h-4 w-4 text-muted stroke-[1.5] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>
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
