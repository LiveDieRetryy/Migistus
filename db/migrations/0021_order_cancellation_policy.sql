ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS settlement_locked BOOLEAN DEFAULT false;

ALTER TABLE product_orders
  ADD COLUMN IF NOT EXISTS cancellation_locked BOOLEAN DEFAULT false;

UPDATE orders
SET settlement_locked = true
WHERE escrow_status = 'settled' AND settlement_locked IS NOT true;
