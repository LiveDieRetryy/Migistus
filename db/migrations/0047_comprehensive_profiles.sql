ALTER TABLE user_profiles
  ADD COLUMN IF NOT EXISTS section_order JSONB NOT NULL DEFAULT '["overview","activity","reviews","collections","achievements","parties","events","gallery","about"]',
  ADD COLUMN IF NOT EXISTS hidden_sections JSONB NOT NULL DEFAULT '[]';
