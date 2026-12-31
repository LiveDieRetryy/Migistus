-- Add display name styling columns to user_profiles table
ALTER TABLE user_profiles 
ADD COLUMN IF NOT EXISTS display_name_font TEXT DEFAULT 'gg-sans',
ADD COLUMN IF NOT EXISTS display_name_effect TEXT DEFAULT 'solid',
ADD COLUMN IF NOT EXISTS display_name_color TEXT DEFAULT '#ffffff',
ADD COLUMN IF NOT EXISTS display_name_color_secondary TEXT DEFAULT '#000000';

-- Update existing profiles to have default styles
UPDATE user_profiles 
SET display_name_font = 'gg-sans', display_name_effect = 'solid', display_name_color = '#ffffff', display_name_color_secondary = '#000000'
WHERE display_name_font IS NULL OR display_name_effect IS NULL OR display_name_color IS NULL OR display_name_color_secondary IS NULL;

-- Add comments explaining the columns
COMMENT ON COLUMN user_profiles.display_name_font IS 'Display name font style: gg-sans, tempo, sakura, jellybean, modern, medieval, 8-bit, vampyre (Migistus/Admin only)';
COMMENT ON COLUMN user_profiles.display_name_effect IS 'Display name text effect: solid, gradient, neon, toon, pop (Migistus/Admin only)';
COMMENT ON COLUMN user_profiles.display_name_color IS 'Display name primary color in hex format (Migistus/Admin only)';
COMMENT ON COLUMN user_profiles.display_name_color_secondary IS 'Display name secondary color in hex format for gradient/neon/toon/pop effects (Migistus/Admin only)';
