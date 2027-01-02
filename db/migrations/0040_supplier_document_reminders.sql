ALTER TABLE supplier_document_requests
  ADD COLUMN IF NOT EXISTS reminder_sent_at TIMESTAMP;
