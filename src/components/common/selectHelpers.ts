export interface SelectOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
}

/**
 * Normalizes Vietnamese text (diacritic-insensitive, maps đ/Đ -> d, lowercased & trimmed)
 * for smooth live dropdown filtering.
 */
export function normalizeSelectSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .trim();
}

export function filterSelectOptions(
  options: readonly SelectOption[],
  query: string
): SelectOption[] {
  const normalizedQuery = normalizeSelectSearchText(query);
  if (!normalizedQuery) return [...options];
  return options.filter((opt) => {
    const labelMatch = normalizeSelectSearchText(opt.label).includes(
      normalizedQuery
    );
    const descMatch = opt.description
      ? normalizeSelectSearchText(opt.description).includes(normalizedQuery)
      : false;
    return labelMatch || descMatch;
  });
}
