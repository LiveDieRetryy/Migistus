ALTER TABLE notification_preferences
  ADD COLUMN IF NOT EXISTS digest_frequency VARCHAR(20) DEFAULT 'realtime';
