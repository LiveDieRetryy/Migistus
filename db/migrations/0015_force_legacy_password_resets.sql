ALTER TABLE users
  ADD COLUMN IF NOT EXISTS password_reset_required BOOLEAN DEFAULT false;

UPDATE users
SET password_reset_required = true,
    updated_at = CURRENT_TIMESTAMP
WHERE password_reset_required IS NOT TRUE;

DELETE FROM sessions;
