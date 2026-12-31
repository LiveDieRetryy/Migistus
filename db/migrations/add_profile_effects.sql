-- Add avatar and profile effect columns to user_profiles table
ALTER TABLE user_profiles 
ADD COLUMN IF NOT EXISTS avatar_effect TEXT DEFAULT 'none',
ADD COLUMN IF NOT EXISTS profile_effect TEXT DEFAULT 'none';

-- Update existing profiles to have default effects
UPDATE user_profiles 
SET avatar_effect = 'none', profile_effect = 'none' 
WHERE avatar_effect IS NULL OR profile_effect IS NULL;

-- Add comment explaining the columns
COMMENT ON COLUMN user_profiles.avatar_effect IS 'Avatar decoration effect: none, glow, pulse, fire, ice, rainbow, sparkle, electric, aurora, cosmic, neon, energy, prismatic, starfield, rings, aura';
COMMENT ON COLUMN user_profiles.profile_effect IS 'Profile background effect: none, particles, matrix, neuralnet, quantumfield, cybercity, dnahelix, accelerator, wormhole, fractal, plasmastorm, voidrift';
