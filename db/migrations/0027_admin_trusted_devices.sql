CREATE TABLE IF NOT EXISTS admin_trusted_devices (
  id UUID PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash VARCHAR(255) NOT NULL UNIQUE,
  label TEXT,
  ip_address VARCHAR(100),
  user_agent TEXT,
  expires_at TIMESTAMP NOT NULL,
  last_used_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  revoked_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_admin_trusted_devices_user
  ON admin_trusted_devices(user_id, expires_at DESC);
