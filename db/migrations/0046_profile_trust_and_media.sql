CREATE TABLE IF NOT EXISTS profile_gallery_items (
  id BIGSERIAL PRIMARY KEY,
  owner_type VARCHAR(20) NOT NULL CHECK (owner_type IN ('user', 'supplier')),
  owner_id INTEGER NOT NULL,
  item_type VARCHAR(20) NOT NULL DEFAULT 'image'
    CHECK (item_type IN ('image', 'video', 'link')),
  url TEXT NOT NULL,
  caption TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  visibility VARCHAR(20) NOT NULL DEFAULT 'public'
    CHECK (visibility IN ('public', 'members', 'private')),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_profile_gallery_owner
  ON profile_gallery_items(owner_type, owner_id, sort_order, created_at DESC);

CREATE TABLE IF NOT EXISTS profile_collections (
  id BIGSERIAL PRIMARY KEY,
  owner_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(160) NOT NULL,
  description TEXT,
  visibility VARCHAR(20) NOT NULL DEFAULT 'public'
    CHECK (visibility IN ('public', 'members', 'private')),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS profile_collection_items (
  id BIGSERIAL PRIMARY KEY,
  collection_id BIGINT NOT NULL REFERENCES profile_collections(id) ON DELETE CASCADE,
  product_id INTEGER REFERENCES products(id) ON DELETE CASCADE,
  gallery_item_id BIGINT REFERENCES profile_gallery_items(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  CHECK (product_id IS NOT NULL OR gallery_item_id IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS profile_reports (
  id BIGSERIAL PRIMARY KEY,
  reporter_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type VARCHAR(30) NOT NULL
    CHECK (target_type IN ('user', 'supplier', 'gallery', 'post', 'party', 'event', 'proposal', 'supplier_question')),
  target_id BIGINT NOT NULL,
  reason VARCHAR(60) NOT NULL,
  description TEXT,
  severity VARCHAR(20) NOT NULL DEFAULT 'medium'
    CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'investigating', 'resolved', 'dismissed', 'appealed')),
  reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  reviewer_notes TEXT,
  action_taken VARCHAR(120),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at TIMESTAMP,
  resolved_at TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_profile_reports_status
  ON profile_reports(status, severity, created_at DESC);

CREATE TABLE IF NOT EXISTS profile_report_appeals (
  id BIGSERIAL PRIMARY KEY,
  report_id BIGINT NOT NULL REFERENCES profile_reports(id) ON DELETE CASCADE,
  submitted_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'rejected')),
  reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  reviewer_notes TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at TIMESTAMP
);

CREATE TABLE IF NOT EXISTS supplier_questions (
  id BIGSERIAL PRIMARY KEY,
  supplier_profile_id INTEGER NOT NULL REFERENCES supplier_profiles(id) ON DELETE CASCADE,
  asked_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question TEXT NOT NULL CHECK (length(question) BETWEEN 10 AND 2000),
  answer TEXT,
  is_public BOOLEAN NOT NULL DEFAULT true,
  verified_purchase BOOLEAN NOT NULL DEFAULT false,
  asked_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  answered_at TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_supplier_questions_profile
  ON supplier_questions(supplier_profile_id, is_public, asked_at DESC);

CREATE TABLE IF NOT EXISTS supplier_follows (
  id BIGSERIAL PRIMARY KEY,
  supplier_profile_id INTEGER NOT NULL REFERENCES supplier_profiles(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  notify_launches BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(supplier_profile_id, user_id)
);

CREATE TABLE IF NOT EXISTS profile_favorites (
  id BIGSERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  favorite_type VARCHAR(20) NOT NULL
    CHECK (favorite_type IN ('supplier', 'collection', 'profile')),
  favorite_id BIGINT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, favorite_type, favorite_id)
);

CREATE TABLE IF NOT EXISTS profile_share_events (
  id BIGSERIAL PRIMARY KEY,
  profile_type VARCHAR(20) NOT NULL CHECK (profile_type IN ('user', 'supplier')),
  profile_id BIGINT NOT NULL,
  sharer_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  referral_code VARCHAR(120),
  source VARCHAR(60),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE notification_preferences
  ADD COLUMN IF NOT EXISTS notify_on_guild_rank BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS notify_on_supplier_updates BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS notify_on_profile_questions BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS notify_on_community_events BOOLEAN NOT NULL DEFAULT true;
