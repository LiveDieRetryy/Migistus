import assert from 'node:assert/strict';
import test from 'node:test';
import { RefundValidationError, validateRefundAmount } from '../src/lib/refunds';

test('refund requests cannot exceed the remaining order balance', () => {
  assert.doesNotThrow(() => validateRefundAmount(100, 25, 75));
  assert.throws(
    () => validateRefundAmount(100, 25, 76),
    (error) => error instanceof RefundValidationError && error.status === 400
  );
  assert.throws(() => validateRefundAmount(100, 100, 1), RefundValidationError);
  assert.throws(() => validateRefundAmount(100, 0, 0), RefundValidationError);
});
