import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateEscrowRefund, canCustomerCancelOrder, normalizeShippingAddress, OrderValidationError, resolveDemandPrice, resolveOrderItems, resolveProductCapacity } from '../src/lib/orders';

const products = new Map([
  [1, { id: 1, name: 'Server product', image: '/server.png', price: 19.99, stage: 'community-drops' }],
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

test('order pricing uses the highest unlocked demand tier', () => {
  const price = resolveDemandPrice({
    id: 1,
    name: 'Guild product',
    price: 100,
    pledges: 55,
    pricingTiers: [
      { quantity: 1, price: 100 },
      { quantity: 25, price: 90 },
      { quantity: 50, price: 80 },
      { quantity: 100, price: 70 },
    ],
  });

  assert.equal(price, 80);
});

test('escrow refunds only the price reduction and never creates a debt', () => {
  assert.equal(calculateEscrowRefund(100, 80), 20);
  assert.equal(calculateEscrowRefund(80, 100), 0);
});

test('customer cancellation closes after settlement or shipment', () => {
  assert.equal(canCustomerCancelOrder({ status: 'pending', escrow_status: 'reserved' }), true);
  assert.equal(canCustomerCancelOrder({ status: 'processing', escrow_status: 'settled' }), false);
  assert.equal(canCustomerCancelOrder({ status: 'shipped', escrow_status: 'reserved' }), false);
  assert.equal(canCustomerCancelOrder({ status: 'pending', settlement_locked: true }), false);
});

test('shipping addresses are normalized and incomplete addresses are rejected', () => {
  assert.deepEqual(normalizeShippingAddress({
    name: 'Alex Smith',
    address: '100 Market Street',
    city: 'Austin',
    state: 'TX',
    zip: '78701',
  }), {
    name: 'Alex Smith',
    firstName: 'Alex',
    lastName: 'Smith',
    address: '100 Market Street',
    address1: '100 Market Street',
    city: 'Austin',
    state: 'TX',
    zip: '78701',
    zipCode: '78701',
    country: 'United States',
  });
  assert.throws(() => normalizeShippingAddress({ city: 'Austin' }), OrderValidationError);
});

test('product capacity uses stock first and supplier capacity as fallback', () => {
  assert.equal(resolveProductCapacity({ capacity: 25, details: { commercial: { monthlyCapacity: 100 } } }), 25);
  assert.equal(resolveProductCapacity({ details: { stockAvailable: 15, commercial: { monthlyCapacity: 100 } } }), 15);
  assert.equal(resolveProductCapacity({ details: { commercial: { monthlyCapacity: 100 } } }), 100);
});
