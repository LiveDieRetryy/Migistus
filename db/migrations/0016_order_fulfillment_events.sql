CREATE TABLE IF NOT EXISTS order_fulfillment_events (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  status VARCHAR(50) NOT NULL,
  tracking_number VARCHAR(255),
  note TEXT,
  actor_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_order_fulfillment_events_order
  ON order_fulfillment_events(order_id, created_at);

INSERT INTO order_fulfillment_events (order_id, status, created_at)
SELECT id, status, COALESCE(updated_at, created_at)
FROM orders
WHERE NOT EXISTS (
  SELECT 1 FROM order_fulfillment_events e WHERE e.order_id = orders.id
);
