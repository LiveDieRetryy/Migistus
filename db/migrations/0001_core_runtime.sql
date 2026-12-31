ALTER TABLE products
  ADD COLUMN IF NOT EXISTS goal DECIMAL(12, 2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS link TEXT DEFAULT '',
  ADD COLUMN IF NOT EXISTS timeframe VARCHAR(100) DEFAULT '30 days',
  ADD COLUMN IF NOT EXISTS votes INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS pledges INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS pricing_tiers JSONB DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS vote_end_date TIMESTAMP,
  ADD COLUMN IF NOT EXISTS promoted_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS completed_at TIMESTAMP;

ALTER TABLE analytics_events
  ADD COLUMN IF NOT EXISTS event_data JSONB DEFAULT '{}'::jsonb;

ALTER TABLE moderation_actions
  ADD COLUMN IF NOT EXISTS target_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS target_type VARCHAR(50),
  ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS details JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS resolved_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMP;

ALTER TABLE supplier_profiles
  ADD COLUMN IF NOT EXISTS supplier_code VARCHAR(100),
  ADD COLUMN IF NOT EXISTS contact_person VARCHAR(255),
  ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'active',
  ADD COLUMN IF NOT EXISTS business_description TEXT;

ALTER TABLE user_profiles
  ADD COLUMN IF NOT EXISTS avatar_effect TEXT DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS profile_effect TEXT DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS display_name_font TEXT DEFAULT 'gg-sans',
  ADD COLUMN IF NOT EXISTS display_name_effect TEXT DEFAULT 'solid',
  ADD COLUMN IF NOT EXISTS display_name_color TEXT DEFAULT '#ffffff',
  ADD COLUMN IF NOT EXISTS display_name_color_secondary TEXT DEFAULT '#000000';

CREATE TABLE IF NOT EXISTS verification_tokens (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) NOT NULL,
  code VARCHAR(100) NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  used BOOLEAN DEFAULT false,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) NOT NULL,
  token VARCHAR(255) UNIQUE NOT NULL,
  expires_at TIMESTAMP NOT NULL,
  used BOOLEAN DEFAULT false,
  used_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS system_settings (
  key VARCHAR(100) PRIMARY KEY,
  value TEXT NOT NULL,
  value_type VARCHAR(20) NOT NULL DEFAULT 'string',
  description TEXT,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS feature_flags (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) UNIQUE NOT NULL,
  enabled BOOLEAN DEFAULT false,
  description TEXT,
  rollout_percentage INTEGER DEFAULT 100 CHECK (rollout_percentage BETWEEN 0 AND 100),
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS admin_audit_logs (
  id SERIAL PRIMARY KEY,
  admin_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  action VARCHAR(100) NOT NULL,
  target_type VARCHAR(100),
  target_id VARCHAR(100),
  details JSONB DEFAULT '{}'::jsonb,
  ip_address VARCHAR(45),
  user_agent TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS notifications (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type VARCHAR(100) NOT NULL,
  title VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  action_url TEXT,
  action_text VARCHAR(100),
  metadata JSONB DEFAULT '{}'::jsonb,
  priority VARCHAR(20) DEFAULT 'normal',
  is_read BOOLEAN DEFAULT false,
  read_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE notifications
  ADD COLUMN IF NOT EXISTS link TEXT,
  ADD COLUMN IF NOT EXISTS read BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS action_url TEXT,
  ADD COLUMN IF NOT EXISTS action_text VARCHAR(100),
  ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS priority VARCHAR(20) DEFAULT 'normal',
  ADD COLUMN IF NOT EXISTS is_read BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS read_at TIMESTAMP;

UPDATE notifications
SET action_url = COALESCE(action_url, link),
    is_read = COALESCE(read, false)
WHERE action_url IS NULL OR is_read IS DISTINCT FROM read;

CREATE TABLE IF NOT EXISTS notification_preferences (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  email_enabled BOOLEAN DEFAULT true,
  push_enabled BOOLEAN DEFAULT true,
  sms_enabled BOOLEAN DEFAULT false,
  notify_on_votes BOOLEAN DEFAULT true,
  notify_on_comments BOOLEAN DEFAULT true,
  notify_on_follows BOOLEAN DEFAULT true,
  notify_on_messages BOOLEAN DEFAULT true,
  notify_on_product_updates BOOLEAN DEFAULT true,
  notify_on_orders BOOLEAN DEFAULT true,
  quiet_hours_start TIME,
  quiet_hours_end TIME,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE notification_preferences
  ADD COLUMN IF NOT EXISTS votes BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS pledges BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS messages BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS followers BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS product_updates BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS sms_enabled BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS notify_on_votes BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS notify_on_comments BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS notify_on_follows BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS notify_on_messages BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS notify_on_product_updates BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS notify_on_orders BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS quiet_hours_start TIME,
  ADD COLUMN IF NOT EXISTS quiet_hours_end TIME;

UPDATE notification_preferences
SET notify_on_votes = COALESCE(votes, true),
    notify_on_messages = COALESCE(messages, true),
    notify_on_follows = COALESCE(followers, true),
    notify_on_product_updates = COALESCE(product_updates, true)
WHERE votes IS NOT NULL
   OR messages IS NOT NULL
   OR followers IS NOT NULL
   OR product_updates IS NOT NULL;

CREATE TABLE IF NOT EXISTS email_queue (
  id SERIAL PRIMARY KEY,
  recipient_email VARCHAR(255) NOT NULL,
  recipient_name VARCHAR(255),
  subject TEXT NOT NULL,
  html_content TEXT NOT NULL,
  text_content TEXT,
  template_id VARCHAR(100),
  template_data JSONB DEFAULT '{}'::jsonb,
  priority VARCHAR(20) DEFAULT 'normal',
  scheduled_for TIMESTAMP,
  status VARCHAR(20) DEFAULT 'pending',
  attempts INTEGER DEFAULT 0,
  last_error TEXT,
  last_attempt_at TIMESTAMP,
  sent_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS realtime_sessions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  session_id VARCHAR(255) NOT NULL,
  socket_id VARCHAR(255) UNIQUE NOT NULL,
  ip_address VARCHAR(45),
  user_agent TEXT,
  last_activity TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS product_lifecycle_config (
  id SERIAL PRIMARY KEY,
  voting_to_coming_soon_threshold INTEGER NOT NULL DEFAULT 50,
  coming_soon_duration INTEGER NOT NULL DEFAULT 7,
  community_drops_duration INTEGER NOT NULL DEFAULT 7,
  auto_promotion_enabled BOOLEAN NOT NULL DEFAULT true,
  updated_by VARCHAR(255),
  last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS site_settings (
  id SERIAL PRIMARY KEY,
  maintenance_mode BOOLEAN DEFAULT false,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS moderation_settings (
  id SERIAL PRIMARY KEY,
  profanity_list JSONB DEFAULT '[]'::jsonb,
  filter_settings JSONB DEFAULT '{}'::jsonb,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS moderation_logs (
  id SERIAL PRIMARY KEY,
  type VARCHAR(100) NOT NULL,
  action VARCHAR(100) NOT NULL,
  report_id INTEGER REFERENCES reports(id) ON DELETE SET NULL,
  moderator_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  reported_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS email_campaigns (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  subject VARCHAR(500) NOT NULL,
  content TEXT NOT NULL,
  target_tier VARCHAR(50),
  scheduled_for TIMESTAMP,
  status VARCHAR(50) DEFAULT 'draft',
  sent_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS product_chat_messages (
  id SERIAL PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sender_name VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  filtered BOOLEAN DEFAULT false,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS community_polls (
  id SERIAL PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  category VARCHAR(100) DEFAULT 'general',
  options JSONB DEFAULT '[]'::jsonb,
  status VARCHAR(50) DEFAULT 'pending',
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  vote_count INTEGER DEFAULT 0,
  end_date TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS product_orders (
  id VARCHAR(100) PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  username VARCHAR(255) NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  order_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  status VARCHAR(50) DEFAULT 'pending'
);

INSERT INTO product_lifecycle_config (
  voting_to_coming_soon_threshold,
  coming_soon_duration,
  community_drops_duration,
  auto_promotion_enabled,
  updated_by
)
SELECT 50, 7, 7, true, 'migration'
WHERE NOT EXISTS (SELECT 1 FROM product_lifecycle_config);

INSERT INTO site_settings (maintenance_mode)
SELECT false
WHERE NOT EXISTS (SELECT 1 FROM site_settings);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
  ON notifications(user_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_email_queue_pending
  ON email_queue(status, scheduled_for, created_at);
CREATE INDEX IF NOT EXISTS idx_realtime_sessions_user
  ON realtime_sessions(user_id, last_activity DESC);
CREATE INDEX IF NOT EXISTS idx_product_chat_product
  ON product_chat_messages(product_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_product_orders_user
  ON product_orders(user_id, order_date DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_admin
  ON admin_audit_logs(admin_id, created_at DESC);
