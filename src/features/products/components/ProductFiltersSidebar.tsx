import React, { useState } from 'react';
import type { Category, ProductCondition } from '@/contracts/api.generated';
import { getStatusMeta } from '@/components/common';
import {
  PUBLIC_PRODUCT_STATUSES,
  type PublicProductStatus,
} from '../utils/filterHelpers';
import {
  Check,
  ChevronDown,
  FileCheck2,
  Folder,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';

export interface ProductFiltersSidebarProps {
  categories: Category[];
  selectedCategoryId?: string;
  selectedStatuses: PublicProductStatus[];
  selectedCondition?: ProductCondition;
  hasAppraisal?: boolean;
  isLoadingCategories?: boolean;
  onCategoryChange: (categoryId?: string) => void;
  onToggleStatus: (status: PublicProductStatus) => void;
  onConditionChange: (condition?: ProductCondition) => void;
  onToggleHasAppraisal: () => void;
  onResetFilters: () => void;
  activeFilterCount: number;
}

const CONDITION_RADIO_OPTIONS: Array<{
  value?: ProductCondition;
  label: string;
}> = [
  { value: undefined, label: 'Tất cả tình trạng' },
  { value: 'NEW', label: 'Mới 100% (Fullbox)' },
  { value: 'LIKE_NEW', label: 'Như mới (99%)' },
  { value: 'USED', label: 'Đã qua sử dụng' },
];

export const ProductFiltersSidebar: React.FC<ProductFiltersSidebarProps> = ({
  categories,
  selectedCategoryId,
  selectedStatuses,
  selectedCondition,
  hasAppraisal = false,
  isLoadingCategories = false,
  onCategoryChange,
  onToggleStatus,
  onConditionChange,
  onToggleHasAppraisal,
  onResetFilters,
  activeFilterCount,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <aside className="space-y-4">
      {/* Mobile collapse trigger */}
      <button
        type="button"
        onClick={() => setMobileOpen((prev) => !prev)}
        className="w-full lg:hidden flex items-center justify-between gap-2 px-4 py-3 rounded-lg bg-surface border border-hairline text-xs font-semibold text-ink"
      >
        <span className="inline-flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 stroke-[1.5]" />
          <span>Bộ lọc chuyên sâu</span>
          {activeFilterCount > 0 && (
            <span className="num px-1.5 py-0.5 rounded-full bg-vermilion text-white text-[10px]">
              {activeFilterCount}
            </span>
          )}
        </span>
        <ChevronDown
          className={`h-4 w-4 text-muted transition-transform ${
            mobileOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {/* Main Filter Panel */}
      <div
        className={`${
          mobileOpen ? 'block' : 'hidden'
        } lg:block bg-surface border border-hairline rounded-lg overflow-hidden`}
      >
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-hairline bg-stone/50 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-ink">
            <SlidersHorizontal className="h-3.5 w-3.5 stroke-[1.75]" />
            <span>Bộ lọc chuyên sâu</span>
          </div>
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1 text-xs font-semibold text-vermilion hover:underline"
            >
              <RotateCcw className="h-3 w-3 stroke-[1.75]" />
              <span>Đặt lại</span>
            </button>
          )}
        </div>

        <div className="divide-y divide-hairline">
          {/* 1. Category vertical list with scrollbar */}
          <div className="p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-ink">
                Danh mục tài sản
              </span>
              <Folder className="h-3.5 w-3.5 text-muted stroke-[1.5]" />
            </div>

            {isLoadingCategories ? (
              <p className="text-xs text-muted py-2">Đang tải danh mục...</p>
            ) : (
              <div className="max-h-52 overflow-y-auto custom-scrollbar pr-1 space-y-1">
                <button
                  type="button"
                  onClick={() => onCategoryChange(undefined)}
                  className={`w-full text-left px-2.5 py-2 rounded-md text-xs transition-colors flex items-center justify-between gap-2 ${
                    !selectedCategoryId
                      ? 'bg-ink text-white font-semibold'
                      : 'text-ink hover:bg-canvas'
                  }`}
                >
                  <span className="truncate">Tất cả danh mục</span>
                </button>

                {categories.map((cat) => {
                  const isActive = selectedCategoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => onCategoryChange(cat.id)}
                      className={`w-full text-left px-2.5 py-2 rounded-md text-xs transition-colors flex items-center justify-between gap-2 ${
                        isActive
                          ? 'bg-ink text-white font-semibold'
                          : 'text-ink hover:bg-canvas'
                      }`}
                    >
                      <span className="truncate">{cat.name}</span>
                      {isActive && (
                        <Check className="h-3.5 w-3.5 shrink-0 stroke-[2]" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 2. Transaction Status (Multi-select Checkboxes) */}
          <div className="p-4 space-y-2.5">
            <span className="block text-xs font-semibold text-ink">
              Trạng thái giao dịch
            </span>
            <div className="space-y-2">
              {PUBLIC_PRODUCT_STATUSES.map((status) => {
                const checked = selectedStatuses.includes(status);
                const meta = getStatusMeta('product', status);
                return (
                  <label
                    key={status}
                    className="flex items-center justify-between gap-2 cursor-pointer text-xs text-ink group"
                  >
                    <span className="inline-flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => onToggleStatus(status)}
                        className="h-4 w-4 rounded border-hairline accent-[#D9381E] cursor-pointer"
                      />
                      <span className="truncate group-hover:text-vermilion transition-colors">
                        {meta.label}
                      </span>
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-semibold border ${meta.badgeClass}`}
                    >
                      {status}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* 3. Item Condition (Radio) */}
          <div className="p-4 space-y-2.5">
            <span className="block text-xs font-semibold text-ink">
              Tình trạng hiện vật
            </span>
            <div className="space-y-2">
              {CONDITION_RADIO_OPTIONS.map((opt) => {
                const checked = selectedCondition === opt.value;
                return (
                  <label
                    key={opt.label}
                    className="flex items-center gap-2.5 cursor-pointer text-xs text-ink group"
                  >
                    <input
                      type="radio"
                      name="product-condition-filter"
                      checked={checked}
                      onChange={() => onConditionChange(opt.value)}
                      className="h-4 w-4 accent-[#D9381E] cursor-pointer"
                    />
                    <span
                      className={`group-hover:text-vermilion transition-colors ${
                        checked ? 'font-semibold text-ink' : 'text-ink/85'
                      }`}
                    >
                      {opt.label}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* 4. Appraisal Certificate Filter */}
          <div className="p-4 space-y-2.5">
            <span className="block text-xs font-semibold text-ink">
              Hồ sơ thẩm định
            </span>
            <label className="flex items-center gap-2.5 cursor-pointer text-xs text-ink group">
              <input
                type="checkbox"
                checked={hasAppraisal}
                onChange={onToggleHasAppraisal}
                className="h-4 w-4 rounded border-hairline accent-[#15803D] cursor-pointer"
              />
              <span className="inline-flex items-center gap-1.5 group-hover:text-emerald transition-colors">
                <FileCheck2 className="h-3.5 w-3.5 text-emerald stroke-[1.75]" />
                <span>Có biên bản thẩm định</span>
              </span>
            </label>
          </div>
        </div>
      </div>
    </aside>
  );
};
