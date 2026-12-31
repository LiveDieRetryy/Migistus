ALTER TABLE review_helpful
  ADD COLUMN IF NOT EXISTS is_helpful BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE product_reviews
  ADD COLUMN IF NOT EXISTS not_helpful_count INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_review_helpful_review
  ON review_helpful(review_id, is_helpful);
