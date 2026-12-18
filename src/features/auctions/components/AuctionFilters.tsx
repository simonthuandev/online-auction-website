import React, { useEffect, useMemo, useState } from 'react';
import type { AuctionSortOption } from '@/api/auction.api';
import type { Category } from '@/contracts/api.generated';
import { AppSelect } from '@/components/common';
import { formatVnd } from '@/lib/money';
import {
  AUCTION_SORT_OPTIONS,
  type AuctionFilterState,
  type PublicAuctionStatus,
} from '../utils/auctionHelpers';
import { ArrowUpDown, Folder, RotateCcw, Search, X } from 'lucide-react';

export interface AuctionFiltersProps {
  categories: Category[];
  isLoadingCategories?: boolean;
  filters: AuctionFilterState;
  onFilterChange: (updates: Partial<AuctionFilterState>) => void;
  onResetFilters: () => void;
}

const STATUS_TABS: Array<{
  id?: PublicAuctionStatus;
  label: string;
}> = [
  { id: undefined, label: 'Tất cả' },
  { id: 'ACTIVE', label: 'Đang diễn ra' },
  { id: 'PENDING', label: 'Sắp mở' },
  { id: 'ENDED', label: 'Đã kết thúc' },
];

function sanitizeDigits(raw: string): string {
  return raw.replace(/[^0-9]/g, '').replace(/^0+(?=\d)/, '');
}

export const AuctionFilters: React.FC<AuctionFiltersProps> = ({
  categories,
  isLoadingCategories = false,
  filters,
  onFilterChange,
  onResetFilters,
}) => {
  const [localSearch, setLocalSearch] = useState(filters.search ?? '');
  const [prevSearch, setPrevSearch] = useState(filters.search ?? '');
  if ((filters.search ?? '') !== prevSearch) {
    setPrevSearch(filters.search ?? '');
    setLocalSearch(filters.search ?? '');
  }

  const [minInput, setMinInput] = useState(filters.minPrice ?? '');
  const [maxInput, setMaxInput] = useState(filters.maxPrice ?? '');
  const [prevPriceKey, setPrevPriceKey] = useState(
    `${filters.minPrice ?? ''}:${filters.maxPrice ?? ''}`
  );
  const priceKey = `${filters.minPrice ?? ''}:${filters.maxPrice ?? ''}`;
  if (priceKey !== prevPriceKey) {
    setPrevPriceKey(priceKey);
    setMinInput(filters.minPrice ?? '');
    setMaxInput(filters.maxPrice ?? '');
  }

  const [priceError, setPriceError] = useState<string | null>(null);

  useEffect(() => {
    const handler = setTimeout(() => {
      const sanitized = localSearch.trim();
      const current = (filters.search ?? '').trim();
      if (sanitized !== current) {
        onFilterChange({ search: sanitized || undefined });
      }
    }, 350);

    return () => clearTimeout(handler);
  }, [localSearch, filters.search, onFilterChange]);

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

  const sortOptions = useMemo(
    () => AUCTION_SORT_OPTIONS.map((o) => ({ value: o.value, label: o.label })),
    []
  );

  const handleApplyPriceRange = (event?: React.FormEvent) => {
    event?.preventDefault();
    const min = sanitizeDigits(minInput);
    const max = sanitizeDigits(maxInput);

    if (min && max && BigInt(min) > BigInt(max)) {
      setPriceError('Giá tối thiểu không được lớn hơn giá tối đa.');
      return;
    }
    setPriceError(null);
    onFilterChange({
      minPrice: min || undefined,
      maxPrice: max || undefined,
    });
  };

  const hasAnyActiveFilter = Boolean(
    filters.status ||
      filters.search ||
      filters.categoryId ||
      filters.minPrice ||
      filters.maxPrice ||
      filters.sort !== 'newest'
  );

  return (
    <div className="space-y-4">
      {/* Row 2: Segmented Status Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-1 p-1.5 rounded-xl bg-surface-low border border-hairline overflow-x-auto no-scrollbar max-w-full"
          role="tablist"
          aria-label="Lọc trạng thái phiên đấu giá"
        >
          {STATUS_TABS.map((tab) => {
            const isSelected = filters.status === tab.id;
            const isLiveTab = tab.id === 'ACTIVE';
            return (
              <button
                key={tab.id ?? 'ALL'}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => onFilterChange({ status: tab.id })}
                className={`h-10 px-4 rounded-lg text-sm whitespace-nowrap inline-flex items-center gap-2 transition-all ${
                  isSelected
                    ? 'bg-surface text-ink font-bold shadow-xs'
                    : 'text-muted hover:text-ink font-semibold'
                }`}
              >
                {isLiveTab && (
                  <span
                    className="w-2 h-2 rounded-full bg-danger animate-pulse shrink-0"
                    aria-hidden="true"
                  />
                )}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {hasAnyActiveFilter && (
          <button
            type="button"
            onClick={() => {
              setPriceError(null);
              onResetFilters();
            }}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline whitespace-nowrap"
          >
            <RotateCcw className="h-4 w-4 stroke-[1.75]" />
            <span>Đặt lại bộ lọc</span>
          </button>
        )}
      </div>

      {/* Row 3: Search + Category AppSelect + Sort AppSelect + Price Range (min/max) */}
      <div className="bg-surface border border-hairline rounded-2xl shadow-xs p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-3 items-center">
          {/* Search Input */}
          <div className="xl:col-span-3">
            <label className="relative flex items-center gap-2 h-11 px-3.5 rounded-xl bg-surface-low border border-hairline focus-within:bg-surface focus-within:border-primary transition-colors">
              <Search className="w-4 h-4 text-muted shrink-0 stroke-[1.75]" />
              <input
                type="text"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder="Tìm tên sản phẩm..."
                aria-label="Tìm phiên đấu giá theo tên sản phẩm"
                className="w-full bg-transparent text-sm text-ink placeholder:text-subtle outline-none"
              />
              {localSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setLocalSearch('');
                    onFilterChange({ search: undefined });
                  }}
                  className="text-muted hover:text-ink transition-colors"
                  aria-label="Xóa tìm kiếm"
                >
                  <X className="h-4 w-4 stroke-[1.75]" />
                </button>
              )}
            </label>
          </div>

          {/* Category Searchable AppSelect */}
          <div className="xl:col-span-3">
            <AppSelect
              value={filters.categoryId ?? ''}
              onChange={(val) =>
                onFilterChange({ categoryId: val || undefined })
              }
              options={categoryOptions}
              searchable
              placeholder="Tất cả danh mục"
              searchPlaceholder="Tìm nhanh danh mục..."
              emptyMessage="Không tìm thấy danh mục."
              disabled={isLoadingCategories}
              prefixIcon={<Folder className="h-4 w-4 stroke-[1.75]" />}
              ariaLabel="Lọc theo danh mục"
              triggerClassName="h-11 bg-surface rounded-xl text-sm"
            />
          </div>

          {/* Time / Price Sort AppSelect */}
          <div className="xl:col-span-3">
            <AppSelect
              value={filters.sort}
              onChange={(val) =>
                onFilterChange({ sort: val as AuctionSortOption })
              }
              options={sortOptions}
              prefixIcon={<ArrowUpDown className="h-4 w-4 stroke-[1.75]" />}
              ariaLabel="Sắp xếp phiên đấu giá"
              triggerClassName="h-11 bg-surface rounded-xl text-sm"
            />
          </div>

          {/* Min / Max Price Inputs */}
          <form
            onSubmit={handleApplyPriceRange}
            className="xl:col-span-3 flex items-center gap-2"
          >
            <input
              type="text"
              inputMode="numeric"
              value={minInput}
              onChange={(e) => {
                setPriceError(null);
                setMinInput(sanitizeDigits(e.target.value));
              }}
              placeholder="Giá từ (₫)"
              aria-label="Giá tối thiểu (VND)"
              className="num w-full min-w-0 h-11 px-3 text-sm rounded-xl border border-hairline bg-surface-low text-ink placeholder:text-subtle focus:bg-surface focus:border-primary outline-none transition-colors"
            />
            <span className="text-muted text-sm shrink-0">–</span>
            <input
              type="text"
              inputMode="numeric"
              value={maxInput}
              onChange={(e) => {
                setPriceError(null);
                setMaxInput(sanitizeDigits(e.target.value));
              }}
              placeholder="Đến (₫)"
              aria-label="Giá tối đa (VND)"
              className="num w-full min-w-0 h-11 px-3 text-sm rounded-xl border border-hairline bg-surface-low text-ink placeholder:text-subtle focus:bg-surface focus:border-primary outline-none transition-colors"
            />
            <button
              type="submit"
              className="h-11 px-4 rounded-xl bg-primary hover:bg-primary-hover text-white text-sm font-bold shrink-0 transition-colors"
            >
              Lọc
            </button>
          </form>
        </div>

        {priceError && (
          <p className="text-xs sm:text-sm font-medium text-danger-strong" role="alert">
            {priceError}
          </p>
        )}

        {/* Active Secondary Filter Chips */}
        {(filters.categoryId ||
          filters.search ||
          filters.minPrice ||
          filters.maxPrice) && (
          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-hairline text-xs sm:text-sm">
            <span className="text-muted font-medium">Đang áp dụng:</span>

            {filters.categoryId && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-surface-container text-on-primary-container rounded-full font-medium">
                <span>
                  Danh mục:{' '}
                  {categories.find((c) => c.id === filters.categoryId)?.name ||
                    'Đã chọn'}
                </span>
                <button
                  type="button"
                  onClick={() => onFilterChange({ categoryId: undefined })}
                  aria-label="Bỏ lọc danh mục"
                  className="text-on-primary-container/70 hover:text-ink"
                >
                  <X className="h-3.5 w-3.5 stroke-[1.75]" />
                </button>
              </span>
            )}

            {(filters.minPrice || filters.maxPrice) && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-surface-container text-on-primary-container rounded-full font-medium">
                <span className="num">
                  Giá:{' '}
                  {filters.minPrice ? formatVnd(filters.minPrice) : '0 ₫'} –{' '}
                  {filters.maxPrice ? formatVnd(filters.maxPrice) : 'Không giới hạn'}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onFilterChange({ minPrice: undefined, maxPrice: undefined })
                  }
                  aria-label="Bỏ lọc khoảng giá"
                  className="text-on-primary-container/70 hover:text-ink"
                >
                  <X className="h-3.5 w-3.5 stroke-[1.75]" />
                </button>
              </span>
            )}

            {filters.search && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-surface-container text-on-primary-container rounded-full font-medium">
                <span>Từ khóa: &ldquo;{filters.search}&rdquo;</span>
                <button
                  type="button"
                  onClick={() => {
                    setLocalSearch('');
                    onFilterChange({ search: undefined });
                  }}
                  aria-label="Bỏ lọc từ khóa"
                  className="text-on-primary-container/70 hover:text-ink"
                >
                  <X className="h-3.5 w-3.5 stroke-[1.75]" />
                </button>
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
