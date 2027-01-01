ALTER TABLE admin_audit_logs
  ALTER COLUMN target_id TYPE VARCHAR(200)
  USING target_id::text;
