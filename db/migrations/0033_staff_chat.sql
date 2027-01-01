CREATE TABLE IF NOT EXISTS staff_chat_channels (
  id UUID PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  slug VARCHAR(100) NOT NULL UNIQUE,
  description TEXT,
  channel_type VARCHAR(20) NOT NULL DEFAULT 'group',
  role_scope VARCHAR(30),
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  archived_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT staff_chat_type CHECK (channel_type IN ('group', 'role', 'direct'))
);

CREATE TABLE IF NOT EXISTS staff_chat_members (
  channel_id UUID NOT NULL REFERENCES staff_chat_channels(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  last_read_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (channel_id, user_id)
);

CREATE TABLE IF NOT EXISTS staff_chat_messages (
  id BIGSERIAL PRIMARY KEY,
  channel_id UUID NOT NULL REFERENCES staff_chat_channels(id) ON DELETE CASCADE,
  sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  reply_to_id BIGINT REFERENCES staff_chat_messages(id) ON DELETE SET NULL,
  pinned BOOLEAN NOT NULL DEFAULT false,
  edited_at TIMESTAMP,
  deleted_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_staff_chat_messages_channel
  ON staff_chat_messages(channel_id, created_at DESC);

CREATE TABLE IF NOT EXISTS staff_chat_reactions (
  message_id BIGINT NOT NULL REFERENCES staff_chat_messages(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  emoji VARCHAR(16) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (message_id, user_id, emoji)
);

CREATE TABLE IF NOT EXISTS staff_chat_attachments (
  id UUID PRIMARY KEY,
  message_id BIGINT NOT NULL REFERENCES staff_chat_messages(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  mime_type VARCHAR(150) NOT NULL,
  file_size INTEGER NOT NULL,
  storage_url TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  created_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO staff_chat_channels (id, name, slug, description, channel_type)
VALUES
  ('10000000-0000-4000-8000-000000000001', 'Kingdom General', 'kingdom-general', 'General staff announcements and discussion', 'group'),
  ('10000000-0000-4000-8000-000000000002', 'Operations Room', 'operations-room', 'Orders, lifecycle, suppliers, and fulfillment coordination', 'group'),
  ('10000000-0000-4000-8000-000000000003', 'Security Alerts', 'security-alerts', 'Sensitive security and incident coordination', 'group')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO staff_chat_channels (id, name, slug, description, channel_type, role_scope)
VALUES
  ('10000000-0000-4000-8000-000000000011', 'Support Team', 'support-team', 'Private support staff channel', 'role', 'support'),
  ('10000000-0000-4000-8000-000000000012', 'Supplier Review Team', 'supplier-review-team', 'Private supplier review channel', 'role', 'supplier_reviewer'),
  ('10000000-0000-4000-8000-000000000013', 'Operations Team', 'operations-team', 'Private operations channel', 'role', 'operations'),
  ('10000000-0000-4000-8000-000000000014', 'Finance Team', 'finance-team', 'Private finance channel', 'role', 'finance'),
  ('10000000-0000-4000-8000-000000000015', 'Marketing Team', 'marketing-team', 'Private marketing channel', 'role', 'marketing')
ON CONFLICT (slug) DO NOTHING;
