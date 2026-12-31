interface RequestedOrderItem {
  productId: unknown;
  quantity: unknown;
}

interface OrderProduct {
  id: number;
  name: string;
  image?: string | null;
  price: number | string;
}

export interface PricedOrderItem {
  productId: number;
  productName: string;
  productImage?: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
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
    const serverPrice = Number(product?.price);
    if (!product || !Number.isFinite(serverPrice) || serverPrice <= 0) {
      throw new OrderValidationError(`Product ${productId} is not available for purchase`);
    }

    const unitPrice = Math.round(serverPrice * 100) / 100;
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
