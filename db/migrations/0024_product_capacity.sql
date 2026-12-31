ALTER TABLE products
  ADD COLUMN IF NOT EXISTS capacity INTEGER;

UPDATE products
SET capacity = COALESCE(
  NULLIF((details->>'stockAvailable')::int, 0),
  NULLIF((details->>'stock')::int, 0),
  NULLIF((details#>>'{commercial,monthlyCapacity}')::int, 0),
  NULLIF((details->>'monthlyCapacity')::int, 0)
)
WHERE capacity IS NULL;
