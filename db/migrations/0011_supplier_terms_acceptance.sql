ALTER TABLE supplier_profiles
  ADD COLUMN IF NOT EXISTS terms_version VARCHAR(50),
  ADD COLUMN IF NOT EXISTS terms_accepted_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS terms_accepted_ip VARCHAR(100);

CREATE TABLE IF NOT EXISTS supplier_terms_acceptances (
  id SERIAL PRIMARY KEY,
  supplier_profile_id INTEGER NOT NULL REFERENCES supplier_profiles(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  terms_version VARCHAR(50) NOT NULL,
  accepted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ip_address VARCHAR(100),
  user_agent TEXT,
  UNIQUE (supplier_profile_id, terms_version)
);
