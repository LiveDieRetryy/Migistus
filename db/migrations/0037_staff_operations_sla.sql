ALTER TABLE support_tickets
  ADD COLUMN IF NOT EXISTS sla_due_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS handed_off_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS handoff_note TEXT;

UPDATE support_tickets
SET sla_due_at = CASE priority
  WHEN 'urgent' THEN created_at + INTERVAL '2 hours'
  WHEN 'high' THEN created_at + INTERVAL '12 hours'
  ELSE created_at + INTERVAL '24 hours'
END
WHERE sla_due_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_support_tickets_sla
  ON support_tickets(status, sla_due_at);
