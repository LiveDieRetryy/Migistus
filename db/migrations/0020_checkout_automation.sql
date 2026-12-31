ALTER TABLE notification_preferences
  ADD COLUMN IF NOT EXISTS last_digest_sent_at TIMESTAMP;

ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS recovery_email_sent_at TIMESTAMP;

ALTER TABLE inventory_reservations
  ADD COLUMN IF NOT EXISTS released_at TIMESTAMP;

CREATE TABLE IF NOT EXISTS launch_funnel_events (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  anonymous_id VARCHAR(100),
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  event_type VARCHAR(50) NOT NULL,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_launch_funnel_events_product
  ON launch_funnel_events(product_id, event_type, created_at);
