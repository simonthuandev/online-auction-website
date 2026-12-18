import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, X } from 'lucide-react';
import { filterSelectOptions, type SelectOption } from './selectHelpers.ts';

export type { SelectOption };

export interface AppSelectProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  options: readonly SelectOption[];
  placeholder?: string;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyMessage?: string;
  disabled?: boolean;
  error?: boolean;
  prefixIcon?: React.ReactNode;
  ariaLabel?: string;
  ariaInvalid?: boolean;
  className?: string;
  triggerClassName?: string;
  maxHeightClassName?: string;
}

function findInitialHighlightIndex(
  list: readonly SelectOption[],
  currentValue: string
): number {
  const selectedIdx = list.findIndex(
    (opt) => opt.value === currentValue && !opt.disabled
  );
  if (selectedIdx >= 0) return selectedIdx;
  const firstEnabledIdx = list.findIndex((opt) => !opt.disabled);
  return firstEnabledIdx >= 0 ? firstEnabledIdx : 0;
}

function findNextEnabledIndex(
  list: readonly SelectOption[],
  startIndex: number,
  direction: 1 | -1
): number {
  if (list.length === 0) return -1;
  for (let step = 1; step <= list.length; step += 1) {
    const candidate =
      (startIndex + direction * step + list.length) % list.length;
    if (!list[candidate]?.disabled) {
      return candidate;
    }
  }
  return -1;
}

export const AppSelect: React.FC<AppSelectProps> = ({
  id,
  value,
  onChange,
  onBlur,
  options,
  placeholder = '-- Chọn --',
  searchable = false,
  searchPlaceholder = 'Gõ để tìm nhanh...',
  emptyMessage = 'Không tìm thấy kết quả phù hợp',
  disabled = false,
  error = false,
  prefixIcon,
  ariaLabel,
  ariaInvalid,
  className = '',
  triggerClassName = 'h-11 bg-surface',
  maxHeightClassName = 'max-h-60',
}) => {
  const generatedId = useId();
  const listboxId = `${generatedId}-listbox`;

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const suppressFocusOpenRef = useRef(false);

  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value),
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    if (!searchable) return options;
    return filterSelectOptions(options, searchQuery);
  }, [options, searchable, searchQuery]);

  const safeHighlightedIndex = useMemo(() => {
    if (filteredOptions.length === 0) return -1;
    if (
      highlightedIndex >= 0 &&
      highlightedIndex < filteredOptions.length &&
      !filteredOptions[highlightedIndex]?.disabled
    ) {
      return highlightedIndex;
    }
    return filteredOptions.findIndex((opt) => !opt.disabled);
  }, [filteredOptions, highlightedIndex]);

  const closeMenu = (shouldBlurNotify = false) => {
    setIsOpen(false);
    setSearchQuery('');
    if (shouldBlurNotify) {
      onBlur?.();
    }
  };

  const openMenu = (initialQuery = '') => {
    if (disabled) return;
    const nextList = searchable
      ? filterSelectOptions(options, initialQuery)
      : options;
    setSearchQuery(initialQuery);
    setIsOpen(true);
    setHighlightedIndex(findInitialHighlightIndex(nextList, value));
  };

  const selectOption = (opt: SelectOption) => {
    if (opt.disabled) return;
    onChange(opt.value);
    closeMenu(true);
  };

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDownOutside = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
        setSearchQuery('');
        onBlur?.();
      }
    };

    document.addEventListener('mousedown', handlePointerDownOutside);
    return () => {
      document.removeEventListener('mousedown', handlePointerDownOutside);
    };
  }, [isOpen, onBlur]);

  useEffect(() => {
    if (!isOpen || safeHighlightedIndex < 0) return;
    const activeEl = listRef.current?.querySelector<HTMLElement>(
      `[data-option-index="${safeHighlightedIndex}"]`
    );
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [isOpen, safeHighlightedIndex]);

  const handleToggleButtonClick = () => {
    if (disabled) return;
    if (isOpen) {
      closeMenu(true);
      return;
    }
    openMenu('');
    if (searchable) {
      suppressFocusOpenRef.current = true;
      requestAnimationFrame(() => {
        inputRef.current?.focus();
        suppressFocusOpenRef.current = false;
      });
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (disabled) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!isOpen) {
        openMenu('');
        return;
      }
      const next = findNextEnabledIndex(
        filteredOptions,
        safeHighlightedIndex,
        1
      );
      if (next >= 0) setHighlightedIndex(next);
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!isOpen) {
        openMenu('');
        return;
      }
      const prev = findNextEnabledIndex(
        filteredOptions,
        safeHighlightedIndex < 0 ? 0 : safeHighlightedIndex,
        -1
      );
      if (prev >= 0) setHighlightedIndex(prev);
      return;
    }

    if (event.key === 'Enter') {
      if (isOpen) {
        event.preventDefault();
        const activeOption =
          safeHighlightedIndex >= 0
            ? filteredOptions[safeHighlightedIndex]
            : undefined;
        if (activeOption && !activeOption.disabled) {
          selectOption(activeOption);
        }
      } else if (!searchable) {
        event.preventDefault();
        openMenu('');
      }
      return;
    }

    if (event.key === 'Escape') {
      if (isOpen) {
        event.preventDefault();
        event.stopPropagation();
        closeMenu(false);
        if (searchable) {
          requestAnimationFrame(() => {
            inputRef.current?.select();
          });
        }
      }
      return;
    }

    if (event.key === 'Tab' && isOpen) {
      closeMenu(true);
    }
  };

  const borderClasses = error
    ? 'border-danger focus-within:border-danger'
    : isOpen
      ? 'border-primary ring-2 ring-primary/15'
      : 'border-outline hover:border-primary/60 focus-within:border-primary';

  const activeDescendantId =
    isOpen && safeHighlightedIndex >= 0
      ? `${generatedId}-option-${safeHighlightedIndex}`
      : undefined;

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      {searchable ? (
        <div
          className={`flex items-center w-full rounded-lg border text-sm text-ink transition-colors ${triggerClassName} ${borderClasses} ${
            disabled
              ? 'bg-surface-container text-muted cursor-not-allowed opacity-75 hover:border-outline'
              : ''
          }`}
        >
          {prefixIcon && (
            <span className="pl-3 pr-2 flex items-center text-muted pointer-events-none shrink-0">
              {prefixIcon}
            </span>
          )}

          <input
            ref={inputRef}
            id={id}
            type="text"
            role="combobox"
            autoComplete="off"
            aria-label={ariaLabel}
            aria-expanded={isOpen}
            aria-controls={listboxId}
            aria-activedescendant={activeDescendantId}
            aria-invalid={ariaInvalid ?? error}
            disabled={disabled}
            value={isOpen ? searchQuery : (selectedOption?.label ?? '')}
            placeholder={
              isOpen
                ? selectedOption
                  ? `${selectedOption.label} — ${searchPlaceholder}`
                  : searchPlaceholder
                : placeholder
            }
            onClick={() => {
              if (!isOpen) {
                openMenu('');
              }
            }}
            onFocus={() => {
              if (suppressFocusOpenRef.current) return;
              if (!isOpen) {
                openMenu('');
              }
            }}
            onChange={(event) => {
              const rawValue = event.target.value;
              const nextQuery =
                !isOpen &&
                selectedOption?.label &&
                rawValue.startsWith(selectedOption.label)
                  ? rawValue.slice(selectedOption.label.length)
                  : rawValue;
              const nextList = filterSelectOptions(options, nextQuery);
              setSearchQuery(nextQuery);
              setIsOpen(true);
              setHighlightedIndex(findInitialHighlightIndex(nextList, value));
            }}
            onKeyDown={handleKeyDown}
            className={`w-full h-full bg-transparent text-sm text-ink placeholder:text-muted outline-none min-w-0 ${
              prefixIcon ? 'pl-0' : 'pl-3.5'
            } pr-1 disabled:cursor-not-allowed`}
          />

          <div className="flex items-center pr-2 gap-0.5 shrink-0">
            {isOpen && searchQuery && !disabled && (
              <button
                type="button"
                tabIndex={-1}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setSearchQuery('');
                  setHighlightedIndex(findInitialHighlightIndex(options, value));
                  inputRef.current?.focus();
                }}
                aria-label="Xóa từ khóa tìm danh mục"
                className="p-1 rounded text-muted hover:text-ink transition-colors"
              >
                <X className="h-3.5 w-3.5 stroke-[1.75]" />
              </button>
            )}

            <button
              type="button"
              tabIndex={-1}
              disabled={disabled}
              onMouseDown={(e) => e.preventDefault()}
              onClick={handleToggleButtonClick}
              aria-label={isOpen ? 'Đóng danh sách' : 'Mở danh sách'}
              className="p-1 rounded text-muted hover:text-ink disabled:cursor-not-allowed transition-colors"
            >
              <ChevronDown
                className={`h-4 w-4 stroke-[1.5] transition-transform duration-150 ${
                  isOpen ? 'rotate-180 text-ink' : ''
                }`}
              />
            </button>
          </div>
        </div>
      ) : (
        <button
          id={id}
          type="button"
          role="combobox"
          disabled={disabled}
          aria-label={ariaLabel}
          aria-expanded={isOpen}
          aria-controls={listboxId}
          aria-activedescendant={activeDescendantId}
          aria-invalid={ariaInvalid ?? error}
          onClick={handleToggleButtonClick}
          onKeyDown={handleKeyDown}
          className={`flex items-center justify-between gap-2 w-full rounded-lg border text-sm text-left transition-colors outline-none cursor-pointer ${triggerClassName} ${borderClasses} ${
            prefixIcon ? 'pl-3 pr-3' : 'pl-3.5 pr-3'
          } disabled:bg-surface-container disabled:text-muted disabled:cursor-not-allowed disabled:hover:border-outline`}
        >
          <span className="flex items-center gap-2 min-w-0 flex-1">
            {prefixIcon && (
              <span className="flex items-center text-muted shrink-0">
                {prefixIcon}
              </span>
            )}
            <span
              className={`truncate ${
                selectedOption ? 'text-ink' : 'text-muted'
              }`}
            >
              {selectedOption ? selectedOption.label : placeholder}
            </span>
          </span>
          <ChevronDown
            className={`h-4 w-4 text-muted stroke-[1.5] shrink-0 transition-transform duration-150 ${
              isOpen ? 'rotate-180 text-ink' : ''
            }`}
          />
        </button>
      )}

      {isOpen && (
        <div
          id={listboxId}
          ref={listRef}
          role="listbox"
          className={`absolute left-0 right-0 top-full mt-1.5 z-40 bg-surface border border-outline rounded-xl py-1.5 overflow-y-auto custom-scrollbar shadow-lg shadow-slate-900/10 ${maxHeightClassName}`}
        >
          {filteredOptions.length === 0 ? (
            <div className="px-3.5 py-4 text-center text-xs sm:text-sm text-muted">
              {emptyMessage}
            </div>
          ) : (
            filteredOptions.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isHighlighted = idx === safeHighlightedIndex;

              return (
                <button
                  key={`${opt.value}-${idx}`}
                  id={`${generatedId}-option-${idx}`}
                  data-option-index={idx}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  disabled={opt.disabled}
                  onMouseEnter={() => {
                    if (!opt.disabled) setHighlightedIndex(idx);
                  }}
                  onMouseDown={(e) => {
                    // Prevent input blur before selection completes
                    e.preventDefault();
                  }}
                  onClick={() => selectOption(opt)}
                  className={`w-full px-3.5 py-2.5 text-left text-sm flex items-center justify-between gap-2 transition-colors ${
                    opt.disabled
                      ? 'text-muted/60 cursor-not-allowed'
                      : isSelected
                        ? 'bg-primary-container/70 text-on-primary-container cursor-pointer'
                        : isHighlighted
                          ? 'bg-surface-low text-ink cursor-pointer'
                          : 'text-ink hover:bg-surface-low cursor-pointer'
                  }`}
                >
                  <span className="min-w-0 flex-1">
                    <span
                      className={`block truncate ${
                        isSelected ? 'font-semibold' : 'font-normal'
                      }`}
                    >
                      {opt.label}
                    </span>
                    {opt.description && (
                      <span className="block text-xs text-muted truncate">
                        {opt.description}
                      </span>
                    )}
                  </span>
                  {isSelected && (
                    <Check className="h-4 w-4 text-primary shrink-0 stroke-[2]" />
                  )}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};
