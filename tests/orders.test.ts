import assert from 'node:assert/strict';
import test from 'node:test';
import { OrderValidationError, resolveOrderItems } from '../src/lib/orders';

const products = new Map([
  [1, { id: 1, name: 'Server product', image: '/server.png', price: 19.99 }],
]);

test('order pricing comes from the server product record', async () => {
  const result = await resolveOrderItems(
    [{
      productId: 1,
      quantity: 2,
      unitPrice: 0.01,
      totalPrice: 0.02,
      productName: 'Forged product',
    } as any],
    async (productId) => products.get(productId) || null
  );

  assert.equal(result.items[0].productName, 'Server product');
  assert.equal(result.items[0].unitPrice, 19.99);
  assert.equal(result.items[0].totalPrice, 39.98);
  assert.equal(result.totalAmount, 39.98);
});

test('invalid quantities and unavailable products are rejected', async () => {
  await assert.rejects(
    resolveOrderItems([{ productId: 1, quantity: 101 }], async (productId) => products.get(productId) || null),
    OrderValidationError
  );
  await assert.rejects(
    resolveOrderItems([{ productId: 999, quantity: 1 }], async () => null),
    OrderValidationError
  );
});
