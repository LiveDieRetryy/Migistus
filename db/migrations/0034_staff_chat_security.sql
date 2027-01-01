ALTER TABLE staff_chat_channels
  ADD COLUMN IF NOT EXISTS access_permission VARCHAR(100);

ALTER TABLE staff_chat_attachments
  ADD COLUMN IF NOT EXISTS encryption_iv VARCHAR(64),
  ADD COLUMN IF NOT EXISTS encryption_tag VARCHAR(64);

UPDATE staff_chat_channels
SET access_permission = 'security.manage'
WHERE slug = 'security-alerts';

DELETE FROM staff_chat_attachments
WHERE encryption_iv IS NULL OR encryption_tag IS NULL;
