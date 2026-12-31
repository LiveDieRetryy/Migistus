ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS charged_amount DECIMAL(12,2),
  ADD COLUMN IF NOT EXISTS final_amount DECIMAL(12,2),
  ADD COLUMN IF NOT EXISTS price_adjustment DECIMAL(12,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS escrow_status VARCHAR(30) DEFAULT 'reserved',
  ADD COLUMN IF NOT EXISTS product_closed_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS stripe_payment_intent_id VARCHAR(255);

ALTER TABLE order_items
  ADD COLUMN IF NOT EXISTS final_unit_price DECIMAL(12,2),
  ADD COLUMN IF NOT EXISTS final_total_price DECIMAL(12,2),
  ADD COLUMN IF NOT EXISTS price_adjustment DECIMAL(12,2) DEFAULT 0;

CREATE TABLE IF NOT EXISTS inventory_reservations (
  id SERIAL PRIMARY KEY,
  order_id INTEGER REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  status VARCHAR(20) DEFAULT 'reserved',
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(order_id, product_id)
);

CREATE INDEX IF NOT EXISTS idx_inventory_reservations_product
  ON inventory_reservations(product_id, status);

ALTER TABLE payouts
  ADD COLUMN IF NOT EXISTS order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS supplier_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS gross_amount DECIMAL(12,2),
  ADD COLUMN IF NOT EXISTS platform_fee DECIMAL(12,2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS net_amount DECIMAL(12,2);

CREATE UNIQUE INDEX IF NOT EXISTS idx_payouts_order_supplier
  ON payouts(order_id, supplier_id)
  WHERE order_id IS NOT NULL AND supplier_id IS NOT NULL;

UPDATE orders
SET charged_amount = COALESCE(charged_amount, total_amount),
    final_amount = COALESCE(final_amount, total_amount)
WHERE charged_amount IS NULL OR final_amount IS NULL;

UPDATE order_items
SET final_unit_price = COALESCE(final_unit_price, unit_price),
    final_total_price = COALESCE(final_total_price, total_price)
WHERE final_unit_price IS NULL OR final_total_price IS NULL;
