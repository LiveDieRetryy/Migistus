ALTER TABLE email_queue
  ADD COLUMN IF NOT EXISTS recipient_name VARCHAR(255),
  ADD COLUMN IF NOT EXISTS text_content TEXT,
  ADD COLUMN IF NOT EXISTS template_id VARCHAR(100),
  ADD COLUMN IF NOT EXISTS template_data JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS priority VARCHAR(20) DEFAULT 'normal',
  ADD COLUMN IF NOT EXISTS scheduled_for TIMESTAMP,
  ADD COLUMN IF NOT EXISTS attempts INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_error TEXT,
  ADD COLUMN IF NOT EXISTS last_attempt_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS sent_at TIMESTAMP;

CREATE INDEX IF NOT EXISTS idx_email_queue_pending
  ON email_queue(status, scheduled_for, created_at);
