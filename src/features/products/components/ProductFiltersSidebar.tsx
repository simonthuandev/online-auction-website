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
        className="w-full lg:hidden flex items-center justify-between gap-2 px-4 py-3.5 rounded-xl bg-surface border border-hairline shadow-xs text-sm font-bold text-ink"
      >
        <span className="inline-flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-primary stroke-[1.75]" />
          <span>Bộ lọc chuyên sâu</span>
          {activeFilterCount > 0 && (
            <span className="num px-2 py-0.5 rounded-full bg-primary text-white text-xs font-bold">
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
        } lg:block bg-surface border border-hairline rounded-2xl shadow-xs overflow-hidden`}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-hairline flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-ink">
            <SlidersHorizontal className="h-4 w-4 text-primary stroke-[1.75]" />
            <span>Bộ lọc chuyên sâu</span>
          </div>
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-primary hover:underline"
            >
              <RotateCcw className="h-3.5 w-3.5 stroke-[1.75]" />
              <span>Đặt lại</span>
            </button>
          )}
        </div>

        <div className="divide-y divide-hairline">
          {/* 1. Category vertical list with scrollbar */}
          <div className="p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-ink">
                Danh mục tài sản
              </span>
              <Folder className="h-4 w-4 text-muted stroke-[1.5]" />
            </div>

            {isLoadingCategories ? (
              <p className="text-sm text-muted py-2">Đang tải danh mục...</p>
            ) : (
              <div className="max-h-56 overflow-y-auto custom-scrollbar pr-1 space-y-1">
                <button
                  type="button"
                  onClick={() => onCategoryChange(undefined)}
                  className={`w-full text-left px-3 py-2.5 rounded-xl text-sm transition-colors flex items-center justify-between gap-2 ${
                    !selectedCategoryId
                      ? 'bg-primary-container text-primary font-bold'
                      : 'text-ink hover:bg-surface-low font-medium'
                  }`}
                >
                  <span className="truncate">Tất cả danh mục</span>
                  {!selectedCategoryId && (
                    <Check className="h-4 w-4 shrink-0 stroke-[2]" />
                  )}
                </button>

                {categories.map((cat) => {
                  const isActive = selectedCategoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => onCategoryChange(cat.id)}
                      className={`w-full text-left px-3 py-2.5 rounded-xl text-sm transition-colors flex items-center justify-between gap-2 ${
                        isActive
                          ? 'bg-primary-container text-primary font-bold'
                          : 'text-ink hover:bg-surface-low font-medium'
                      }`}
                    >
                      <span className="truncate">{cat.name}</span>
                      {isActive && (
                        <Check className="h-4 w-4 shrink-0 stroke-[2]" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 2. Transaction Status (Multi-select Checkboxes) */}
          <div className="p-5 space-y-3">
            <span className="block text-sm font-bold text-ink">
              Trạng thái giao dịch
            </span>
            <div className="space-y-2">
              {PUBLIC_PRODUCT_STATUSES.map((status) => {
                const checked = selectedStatuses.includes(status);
                const meta = getStatusMeta('product', status);
                return (
                  <label
                    key={status}
                    className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl cursor-pointer text-sm transition-colors ${
                      checked
                        ? 'bg-primary-container/70 text-on-primary-container font-semibold'
                        : 'bg-surface-low/80 hover:bg-surface-container/70 text-ink'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => onToggleStatus(status)}
                        className="h-4 w-4 rounded border-outline accent-[#2563EB] cursor-pointer"
                      />
                      <span className="truncate">{meta.label}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* 3. Item Condition (Radio) */}
          <div className="p-5 space-y-3">
            <span className="block text-sm font-bold text-ink">
              Tình trạng hiện vật
            </span>
            <div className="space-y-2">
              {CONDITION_RADIO_OPTIONS.map((opt) => {
                const checked = selectedCondition === opt.value;
                return (
                  <label
                    key={opt.label}
                    className="flex items-center gap-2.5 py-1 cursor-pointer text-sm text-ink group"
                  >
                    <input
                      type="radio"
                      name="product-condition-filter"
                      checked={checked}
                      onChange={() => onConditionChange(opt.value)}
                      className="h-4 w-4 accent-[#2563EB] cursor-pointer"
                    />
                    <span
                      className={`group-hover:text-primary transition-colors ${
                        checked ? 'font-bold text-ink' : 'text-muted'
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
          <div className="p-5 space-y-3">
            <span className="block text-sm font-bold text-ink">
              Hồ sơ thẩm định
            </span>
            <label
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border cursor-pointer text-sm transition-colors ${
                hasAppraisal
                  ? 'bg-emerald-soft border-emerald-border text-emerald-strong font-semibold'
                  : 'bg-surface-low/80 border-hairline text-ink hover:bg-emerald-soft/50'
              }`}
            >
              <input
                type="checkbox"
                checked={hasAppraisal}
                onChange={onToggleHasAppraisal}
                className="h-4 w-4 rounded border-outline accent-[#047857] cursor-pointer"
              />
              <span className="inline-flex items-center gap-1.5">
                <FileCheck2 className="h-4 w-4 text-emerald-strong stroke-[1.75]" />
                <span>Có biên bản thẩm định</span>
              </span>
            </label>
          </div>
        </div>
      </div>
    </aside>
  );
};
