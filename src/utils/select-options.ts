export interface FilterableOption {
  value: string;
  label: string;
  description?: string;
}

/** Case-insensitive match against option label, value, or description. */
export function filterSelectOptions<T extends FilterableOption>(
  options: T[],
  query: string,
): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return options;
  return options.filter(
    (o) =>
      o.label.toLowerCase().includes(q) ||
      o.value.toLowerCase().includes(q) ||
      (o.description?.toLowerCase().includes(q) ?? false),
  );
}
