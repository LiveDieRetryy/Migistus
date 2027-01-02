interface RequestedOrderItem {
  productId: unknown;
  quantity: unknown;
}

interface OrderProduct {
  id: number;
  name: string;
  image?: string | null;
  price: number | string;
  pledges?: number | string;
  pricingTiers?: Array<{
    min?: number;
    max?: number;
    quantity?: number;
    price: number | string;
  }> | string;
  stage?: string;
  status?: string;
  stock?: number | string;
  maxPerGuildMember?: number | string;
}

export interface PricedOrderItem {
  productId: number;
  productName: string;
  productImage?: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  finalUnitPrice?: number;
  finalTotalPrice?: number;
  priceAdjustment?: number;
}

export function normalizeShippingAddress(value: unknown): {
  name: string;
  firstName: string;
  lastName: string;
  address: string;
  address1: string;
  city: string;
  state: string;
  zip: string;
  zipCode: string;
  country: string;
} {
  const address = value && typeof value === 'object'
    ? value as Record<string, unknown>
    : {};
  const clean = (key: string, fallback = '') => String(address[key] ?? fallback).trim();
  const fullName = clean('name') || [clean('firstName'), clean('lastName')].filter(Boolean).join(' ');
  const nameParts = fullName.split(/\s+/);
  const normalized = {
    name: fullName,
    firstName: clean('firstName', nameParts.slice(0, 1).join(' ')),
    lastName: clean('lastName', nameParts.slice(1).join(' ')),
    address: clean('address1') || clean('address'),
    address1: clean('address1') || clean('address'),
    city: clean('city'),
    state: clean('state'),
    zip: clean('zipCode') || clean('zip'),
    zipCode: clean('zipCode') || clean('zip'),
    country: clean('country', 'United States'),
  };
  if (!normalized.name || !normalized.address1 || !normalized.city || !normalized.state || !normalized.zipCode) {
    throw new OrderValidationError('Shipping name, address, city, state, and postal code are required');
  }
  return normalized;
}

export function calculateEscrowRefund(chargedAmount: number, finalAmount: number): number {
  return Math.max(0, Math.round((chargedAmount - finalAmount) * 100) / 100);
}

export function canCustomerCancelOrder(order: {
  settlement_locked?: boolean;
  escrow_status?: string;
  status?: string;
}): boolean {
  return !order.settlement_locked
    && order.escrow_status !== 'settled'
    && !['shipped', 'delivered', 'cancelled'].includes(String(order.status));
}

export function resolveDemandPrice(product: OrderProduct): number {
  const basePrice = Number(product.price);
  if (!Number.isFinite(basePrice) || basePrice <= 0) {
    throw new OrderValidationError('Product is not available for purchase');
  }

  let tiers = product.pricingTiers;
  if (typeof tiers === 'string') {
    try {
      tiers = JSON.parse(tiers);
    } catch {
      tiers = [];
    }
  }
  if (!Array.isArray(tiers)) return Math.round(basePrice * 100) / 100;

  const demand = Number(product.pledges || 0);
  const eligible = tiers
    .map((tier) => ({
      minimum: Number(tier.min ?? tier.quantity ?? 1),
      price: Number(tier.price),
    }))
    .filter((tier) =>
      Number.isFinite(tier.minimum)
      && Number.isFinite(tier.price)
      && tier.price > 0
      && demand >= tier.minimum
    )
    .sort((a, b) => b.minimum - a.minimum);

  return Math.round((eligible[0]?.price ?? basePrice) * 100) / 100;
}

export async function resolveOrderItems(
  items: RequestedOrderItem[],
  getProduct: (productId: number) => Promise<OrderProduct | null>
): Promise<{ items: PricedOrderItem[]; totalAmount: number }> {
  const normalizedItems: PricedOrderItem[] = [];

  for (const item of items) {
    const productId = Number(item.productId);
    const quantity = Number(item.quantity);

    if (!Number.isInteger(productId) || productId <= 0) {
      throw new OrderValidationError('Each item requires a valid productId');
    }
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw new OrderValidationError('Each item requires a valid quantity');
    }
    if (quantity > 100) {
      throw new OrderValidationError('Quantity exceeds the per-order limit');
    }

    const product = await getProduct(productId);
    if (!product) {
      throw new OrderValidationError(`Product ${productId} is not available for purchase`);
    }
    if (!['community-drops', 'live'].includes(String(product.stage || product.status || ''))) {
      throw new OrderValidationError(`Product ${productId} is not currently available for purchase`);
    }
    const stock = Number(product.stock);
    if (Number.isFinite(stock) && stock >= 0 && quantity > stock) {
      throw new OrderValidationError(`Only ${stock} units of product ${productId} are available`);
    }
    const maxPerGuildMember = Number(product.maxPerGuildMember);
    if (Number.isFinite(maxPerGuildMember) && maxPerGuildMember > 0 && quantity > maxPerGuildMember) {
      throw new OrderValidationError(`The limit for product ${productId} is ${maxPerGuildMember} per member`);
    }

    const unitPrice = resolveDemandPrice(product);
    normalizedItems.push({
      productId,
      productName: product.name,
      productImage: product.image || undefined,
      quantity,
      unitPrice,
      totalPrice: Math.round(unitPrice * quantity * 100) / 100,
    });
  }

  return {
    items: normalizedItems,
    totalAmount: Math.round(
      normalizedItems.reduce((sum, item) => sum + item.totalPrice, 0) * 100
    ) / 100,
  };
}

export class OrderValidationError extends Error {}

export function resolveProductCapacity(product: {
  capacity?: number | string | null;
  details?: Record<string, unknown>;
}): number | null {
  const details = product.details || {};
  const commercial = details.commercial && typeof details.commercial === 'object'
    ? details.commercial as Record<string, unknown>
    : {};
  const values = [
    product.capacity,
    details.stockAvailable,
    details.stock,
    commercial.monthlyCapacity,
    details.monthlyCapacity,
  ];
  for (const value of values) {
    const capacity = Number(value);
    if (Number.isInteger(capacity) && capacity > 0) return capacity;
  }
  return null;
}
