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
  'capacity',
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

export interface ProductColorOption {
  name: string;
  hexColor: string;
  imageUrl?: string;
  sortOrder?: number;
}

export function canSupplierSubmitProducts(profile: {
  is_active?: boolean;
  is_verified?: boolean;
  terms_version?: string | null;
  terms_accepted_at?: unknown;
}, currentTermsVersion: string = '2026-01-01'): boolean {
  return Boolean(
    profile.is_active
    && profile.is_verified
    && profile.terms_version === currentTermsVersion
    && profile.terms_accepted_at
  );
}

export function validateProductColors(colors: unknown): ProductColorOption[] {
  if (!Array.isArray(colors)) return [];
  const normalized = colors.map((color, index) => ({
    name: String(color?.name || '').trim(),
    hexColor: String(color?.hexColor || '').trim().toLowerCase(),
    imageUrl: color?.imageUrl ? String(color.imageUrl) : undefined,
    sortOrder: index,
  })).filter((color) =>
    color.name.length > 0
    && /^#[0-9a-f]{6}$/i.test(color.hexColor)
  );

  const unique = new Map<string, ProductColorOption>();
  for (const color of normalized) {
    const key = color.name.toLowerCase();
    if (!unique.has(key)) unique.set(key, color);
  }
  return Array.from(unique.values()).slice(0, 12);
}
