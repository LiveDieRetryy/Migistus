ALTER TABLE supplier_profiles
  ADD COLUMN IF NOT EXISTS profile_details JSONB DEFAULT '{}';
