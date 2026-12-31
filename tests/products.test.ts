import assert from 'node:assert/strict';
import test from 'node:test';
import { canSupplierSubmitProducts, normalizeProductNumbers, validateProductColors } from '../src/lib/products';
import { validateNewPassword } from '../src/lib/passwords';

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

test('product colors are normalized, validated, de-duplicated, and capped', () => {
  const colors = validateProductColors([
    { name: 'Black', hexColor: '#000000' },
    { name: ' black ', hexColor: '#111111' },
    { name: 'Invalid', hexColor: 'red' },
    ...Array.from({ length: 20 }, (_, index) => ({
      name: `Color ${index}`,
      hexColor: '#aabbcc',
    })),
  ]);

  assert.equal(colors[0].name, 'Black');
  assert.equal(colors[0].hexColor, '#000000');
  assert.equal(colors.length, 12);
  assert.ok(colors.every((color) => /^#[0-9a-f]{6}$/.test(color.hexColor)));
});

test('supplier product access requires approval and current terms acceptance', () => {
  assert.equal(canSupplierSubmitProducts({
    is_active: true,
    is_verified: true,
    terms_version: '2026-01-01',
    terms_accepted_at: new Date(),
  }), true);
  assert.equal(canSupplierSubmitProducts({
    is_active: true,
    is_verified: true,
    terms_version: '2025-01-01',
    terms_accepted_at: new Date(),
  }), false);
  assert.equal(canSupplierSubmitProducts({
    is_active: false,
    is_verified: true,
    terms_version: '2026-01-01',
    terms_accepted_at: new Date(),
  }), false);
});

test('new passwords require practical length and character variety', () => {
  assert.equal(validateNewPassword('Guild2026x'), null);
  assert.match(validateNewPassword('short1A') || '', /at least 10/i);
  assert.match(validateNewPassword('alllettersarelong') || '', /two character types/i);
  assert.match(validateNewPassword('password12') || '', /predictable/i);
});
