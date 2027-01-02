ALTER TABLE guild_event_rsvps
  ADD COLUMN IF NOT EXISTS reminder_sent_at TIMESTAMP;

CREATE INDEX IF NOT EXISTS idx_guild_event_rsvps_reminders
  ON guild_event_rsvps(status, reminder_sent_at);
