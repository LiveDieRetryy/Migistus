ALTER TABLE payouts
  ADD COLUMN IF NOT EXISTS eligible_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS hold_reason TEXT,
  ADD COLUMN IF NOT EXISTS external_transfer_id VARCHAR(255),
  ADD COLUMN IF NOT EXISTS failed_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS retry_count INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_attempt_at TIMESTAMP;

ALTER TABLE supplier_profiles
  ADD COLUMN IF NOT EXISTS payout_terms_version VARCHAR(50),
  ADD COLUMN IF NOT EXISTS payout_terms_accepted_at TIMESTAMP;

CREATE TABLE IF NOT EXISTS payout_events (
  id SERIAL PRIMARY KEY,
  payout_id INTEGER NOT NULL REFERENCES payouts(id) ON DELETE CASCADE,
  event_type VARCHAR(50) NOT NULL,
  details JSONB DEFAULT '{}',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_payouts_eligible
  ON payouts(status, eligible_at);
CREATE UNIQUE INDEX IF NOT EXISTS idx_payouts_external_transfer
  ON payouts(external_transfer_id)
  WHERE external_transfer_id IS NOT NULL;

ALTER TABLE payouts
  ADD COLUMN IF NOT EXISTS order_item_id INTEGER REFERENCES order_items(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS customer_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE refunds
  ADD COLUMN IF NOT EXISTS order_item_id INTEGER REFERENCES order_items(id) ON DELETE SET NULL;

DROP INDEX IF EXISTS idx_payouts_order_supplier;
CREATE UNIQUE INDEX idx_payouts_order_supplier_item
  ON payouts(order_id, supplier_id, order_item_id)
  WHERE order_id IS NOT NULL AND supplier_id IS NOT NULL AND order_item_id IS NOT NULL;

UPDATE payouts p
SET eligible_at = o.delivered_at + INTERVAL '7 days'
FROM orders o
WHERE p.order_id = o.id
  AND p.eligible_at IS NULL
  AND o.delivered_at IS NOT NULL;
