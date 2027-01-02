CREATE TABLE IF NOT EXISTS system_operational_checks (
  id SERIAL PRIMARY KEY,
  check_type VARCHAR(80) NOT NULL,
  label VARCHAR(255) NOT NULL,
  status VARCHAR(20) NOT NULL,
  details JSONB DEFAULT '{}',
  checked_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  checked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_system_operational_checks_type
  ON system_operational_checks(check_type, checked_at DESC);

CREATE TABLE IF NOT EXISTS operational_alerts (
  id BIGSERIAL PRIMARY KEY,
  alert_type VARCHAR(100) NOT NULL,
  severity VARCHAR(20) NOT NULL DEFAULT 'warning',
  title VARCHAR(255) NOT NULL,
  description TEXT,
  dedupe_key VARCHAR(255) UNIQUE,
  resolved_at TIMESTAMP,
  resolved_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS data_retention_policies (
  key VARCHAR(100) PRIMARY KEY,
  retention_days INTEGER NOT NULL CHECK (retention_days >= 1),
  enabled BOOLEAN NOT NULL DEFAULT true,
  updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO data_retention_policies (key, retention_days, enabled)
VALUES
  ('staff_chat', 365, true),
  ('admin_audit', 730, true),
  ('sessions', 90, true),
  ('notifications', 180, true),
  ('support_tickets', 1095, true)
ON CONFLICT (key) DO NOTHING;
