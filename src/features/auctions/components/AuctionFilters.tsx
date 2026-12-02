import React, { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import type { PublicAuctionStatus } from '../utils/auctionHelpers';

export interface AuctionFiltersProps {
  selectedStatus?: PublicAuctionStatus;
  searchQuery?: string;
  onFilterChange: (filters: {
    status?: PublicAuctionStatus;
    search?: string;
  }) => void;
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

export const AuctionFilters: React.FC<AuctionFiltersProps> = ({
  selectedStatus,
  searchQuery = '',
  onFilterChange,
  onResetFilters,
}) => {
  const [localSearch, setLocalSearch] = useState(searchQuery);
  const [prevSearchQuery, setPrevSearchQuery] = useState(searchQuery);

  if (searchQuery !== prevSearchQuery) {
    setPrevSearchQuery(searchQuery);
    setLocalSearch(searchQuery);
  }

  useEffect(() => {
    const handler = setTimeout(() => {
      const sanitized = localSearch.trim();
      if (sanitized !== (searchQuery ?? '')) {
        onFilterChange({
          status: selectedStatus,
          search: sanitized || undefined,
        });
      }
    }, 350);

    return () => clearTimeout(handler);
  }, [localSearch, selectedStatus, searchQuery, onFilterChange]);

  const handleClearSearch = () => {
    setLocalSearch('');
    onFilterChange({
      status: selectedStatus,
      search: undefined,
    });
  };

  const handleStatusSelect = (status?: PublicAuctionStatus) => {
    onFilterChange({
      status,
      search: localSearch.trim() || undefined,
    });
  };

  const hasActiveFilters = Boolean(
    selectedStatus || (searchQuery && searchQuery.trim().length > 0)
  );

  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
      {/* Status Tabs */}
      <div
        className="flex items-center gap-2 overflow-x-auto no-scrollbar"
        role="tablist"
        aria-label="Lọc trạng thái phiên đấu giá"
      >
        {STATUS_TABS.map((tab) => {
          const isSelected = selectedStatus === tab.id;
          return (
            <button
              key={tab.id ?? 'ALL'}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => handleStatusSelect(tab.id)}
              className={`h-9 px-4 rounded-lg text-sm whitespace-nowrap transition-colors ${
                isSelected
                  ? 'bg-ink text-white font-semibold'
                  : 'bg-surface border border-hairline text-ink hover:border-ink font-medium'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Search Input & Reset */}
      <div className="flex items-center gap-3 w-full md:w-auto">
        <label className="relative flex items-center gap-2 w-full md:w-72 h-9 px-3 rounded-lg bg-surface border border-hairline focus-within:border-ink transition-colors">
          <Search className="w-4 h-4 text-muted shrink-0 stroke-[1.5]" />
          <input
            type="text"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            placeholder="Tìm tên sản phẩm..."
            aria-label="Tìm phiên đấu giá theo tên sản phẩm"
            className="w-full bg-transparent text-sm text-ink placeholder:text-muted outline-none"
          />
          {localSearch && (
            <button
              type="button"
              onClick={handleClearSearch}
              className="text-muted hover:text-ink transition-colors"
              aria-label="Xóa tìm kiếm"
            >
              <X className="h-3.5 w-3.5 stroke-[1.5]" />
            </button>
          )}
        </label>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="text-xs font-semibold text-vermilion hover:underline whitespace-nowrap"
          >
            Đặt lại
          </button>
        )}
      </div>
    </div>
  );
};
