const numericFields = [
  'price',
  'originalPrice',
  'original_price',
  'goal',
  'pledgeGoal',
  'pledge_goal',
  'votes',
  'pledges',
  'stock',
  'stockAvailable',
  'stock_available',
  'lowStockThreshold',
  'maxPerGuildMember',
] as const;

export function normalizeProductNumbers<T extends Record<string, unknown>>(product: T): T {
  const normalized: Record<string, unknown> = { ...product };

  for (const field of numericFields) {
    const value = normalized[field];
    if (value !== null && value !== undefined && value !== '') {
      const number = Number(value);
      if (Number.isFinite(number)) {
        normalized[field] = number as never;
      }
    }
  }

  return normalized as T;
}
