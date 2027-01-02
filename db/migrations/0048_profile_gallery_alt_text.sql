ALTER TABLE profile_gallery_items
  ADD COLUMN IF NOT EXISTS alt_text VARCHAR(500);
