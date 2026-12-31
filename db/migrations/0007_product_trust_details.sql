ALTER TABLE products
  ADD COLUMN IF NOT EXISTS details JSONB DEFAULT '{}'::jsonb;

