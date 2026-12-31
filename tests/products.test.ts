import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeProductNumbers } from '../src/lib/products';

test('Postgres decimal strings are normalized for client numeric formatting', () => {
  const product = normalizeProductNumbers({
    id: 1,
    price: '149.99',
    original_price: '159.99',
    goal: '100.00',
    name: 'Product',
  });

  assert.equal(product.price, 149.99);
  assert.equal(product.original_price, 159.99);
  assert.equal(product.goal, 100);
  assert.equal(product.name, 'Product');
});
