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
  const details = product.details && typeof product.details === 'object'
    ? product.details as Record<string, unknown>
    : {};
  const normalized: Record<string, unknown> = { ...product, ...details };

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
