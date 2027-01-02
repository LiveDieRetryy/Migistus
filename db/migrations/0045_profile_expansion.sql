ALTER TABLE user_profiles
  ADD COLUMN IF NOT EXISTS interests JSONB NOT NULL DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS privacy JSONB NOT NULL DEFAULT '{"profile":"public","location":"country","onlineStatus":true,"activity":"public","parties":"public","events":"public","achievements":"public","search":true,"messages":"members"}',
  ADD COLUMN IF NOT EXISTS featured_post_id INTEGER REFERENCES posts(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS featured_product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS featured_party_id INTEGER REFERENCES guild_parties(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS featured_review_id INTEGER REFERENCES product_reviews(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS profile_analytics_daily (
  id BIGSERIAL PRIMARY KEY,
  profile_type VARCHAR(20) NOT NULL CHECK (profile_type IN ('user', 'supplier')),
  profile_id INTEGER NOT NULL,
  day DATE NOT NULL,
  views INTEGER NOT NULL DEFAULT 0,
  product_clicks INTEGER NOT NULL DEFAULT 0,
  follows INTEGER NOT NULL DEFAULT 0,
  contact_clicks INTEGER NOT NULL DEFAULT 0,
  event_clicks INTEGER NOT NULL DEFAULT 0,
  shares INTEGER NOT NULL DEFAULT 0,
  UNIQUE(profile_type, profile_id, day)
);

CREATE INDEX IF NOT EXISTS idx_profile_analytics_profile_day
  ON profile_analytics_daily(profile_type, profile_id, day DESC);

ALTER TABLE supplier_profiles
  ADD COLUMN IF NOT EXISTS public_profile JSONB NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS restricted_metadata JSONB NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS profile_completeness INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS trust_metrics JSONB NOT NULL DEFAULT '{}';

UPDATE supplier_profiles
SET restricted_metadata = COALESCE(restricted_metadata, '{}'::jsonb) ||
  jsonb_build_object(
    'businessType', profile_details->'businessInfo'->>'businessType',
    'taxIdLast4', RIGHT(COALESCE(profile_details->'businessInfo'->>'taxId', ''), 4),
    'registrationLast4', RIGHT(COALESCE(profile_details->'businessInfo'->>'registrationNumber', ''), 4),
    'privateContactReady', COALESCE(profile_details->'contactInfo'->>'primaryEmail', '') <> ''
  )
WHERE profile_details IS NOT NULL;

UPDATE supplier_profiles
SET profile_details = COALESCE(profile_details, '{}'::jsonb)
  - 'bankingInfo'
  - 'taxDocuments'
  || jsonb_build_object(
    'businessInfo',
    COALESCE(profile_details->'businessInfo', '{}'::jsonb) - 'taxId' - 'registrationNumber'
  )
WHERE profile_details IS NOT NULL;

UPDATE supplier_profiles
SET public_profile = jsonb_build_object(
  'story', COALESCE(profile_details->>'description', description, ''),
  'specialties', COALESCE(profile_details->'specialties', product_categories, '[]'::jsonb),
  'socialMedia', COALESCE(profile_details->'socialMedia', social_links, '{}'::jsonb),
  'shipping', jsonb_build_object(
    'methods', COALESCE(profile_details->'shippingInfo'->'shippingMethods', '[]'::jsonb),
    'averageProcessingTime', COALESCE(profile_details->'shippingInfo'->>'averageProcessingTime', '')
  ),
  'capabilities', jsonb_build_object(
    'minimumOrderValue', COALESCE((profile_details->>'minimumOrderValue')::numeric, 0),
    'paymentTerms', COALESCE(profile_details->>'paymentTerms', ''),
    'returnPolicy', COALESCE(profile_details->>'returnPolicy', '')
  )
);
