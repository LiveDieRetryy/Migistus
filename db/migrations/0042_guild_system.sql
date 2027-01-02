CREATE TABLE IF NOT EXISTS guild_contributions (
  id BIGSERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  contribution_type VARCHAR(80) NOT NULL,
  points INTEGER NOT NULL DEFAULT 0,
  source_type VARCHAR(80),
  source_id VARCHAR(120),
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, contribution_type, source_type, source_id)
);

CREATE INDEX IF NOT EXISTS idx_guild_contributions_user_created
  ON guild_contributions(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS guild_achievements (
  key VARCHAR(80) PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  description TEXT NOT NULL,
  icon VARCHAR(20) NOT NULL DEFAULT '🏅',
  category VARCHAR(60) NOT NULL DEFAULT 'community',
  required_contribution VARCHAR(80),
  required_count INTEGER NOT NULL DEFAULT 1,
  reward_title VARCHAR(120),
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS guild_user_achievements (
  id BIGSERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  achievement_key VARCHAR(80) NOT NULL REFERENCES guild_achievements(key) ON DELETE CASCADE,
  earned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  equipped BOOLEAN NOT NULL DEFAULT false,
  UNIQUE(user_id, achievement_key)
);

CREATE TABLE IF NOT EXISTS guild_quests (
  id SERIAL PRIMARY KEY,
  key VARCHAR(80) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  description TEXT NOT NULL,
  icon VARCHAR(20) NOT NULL DEFAULT '⚔️',
  contribution_type VARCHAR(80) NOT NULL,
  target_count INTEGER NOT NULL CHECK (target_count > 0),
  reward_points INTEGER NOT NULL DEFAULT 0,
  reward_badge VARCHAR(80) REFERENCES guild_achievements(key) ON DELETE SET NULL,
  cadence VARCHAR(20) NOT NULL DEFAULT 'one_time'
    CHECK (cadence IN ('one_time', 'daily', 'weekly')),
  active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS guild_quest_progress (
  id BIGSERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  quest_id INTEGER NOT NULL REFERENCES guild_quests(id) ON DELETE CASCADE,
  period_start DATE NOT NULL,
  current_count INTEGER NOT NULL DEFAULT 0,
  completed_at TIMESTAMP,
  reward_claimed_at TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(user_id, quest_id, period_start)
);

CREATE TABLE IF NOT EXISTS guild_parties (
  id SERIAL PRIMARY KEY,
  slug VARCHAR(120) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  description TEXT NOT NULL,
  category VARCHAR(80) NOT NULL DEFAULT 'general',
  icon VARCHAR(20) NOT NULL DEFAULT '🛡️',
  visibility VARCHAR(20) NOT NULL DEFAULT 'public'
    CHECK (visibility IN ('public', 'private')),
  created_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  archived_at TIMESTAMP
);

CREATE TABLE IF NOT EXISTS guild_party_members (
  id BIGSERIAL PRIMARY KEY,
  party_id INTEGER NOT NULL REFERENCES guild_parties(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role VARCHAR(20) NOT NULL DEFAULT 'member'
    CHECK (role IN ('owner', 'coordinator', 'member')),
  status VARCHAR(20) NOT NULL DEFAULT 'active'
    CHECK (status IN ('pending', 'active', 'banned')),
  joined_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(party_id, user_id)
);

CREATE TABLE IF NOT EXISTS guild_party_posts (
  id BIGSERIAL PRIMARY KEY,
  party_id INTEGER NOT NULL REFERENCES guild_parties(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content TEXT NOT NULL CHECK (length(content) <= 5000),
  pinned BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_guild_party_posts_party_created
  ON guild_party_posts(party_id, pinned DESC, created_at DESC);

CREATE TABLE IF NOT EXISTS guild_events (
  id SERIAL PRIMARY KEY,
  title VARCHAR(180) NOT NULL,
  description TEXT NOT NULL,
  event_type VARCHAR(60) NOT NULL DEFAULT 'gathering',
  location_url TEXT,
  starts_at TIMESTAMP NOT NULL,
  ends_at TIMESTAMP,
  capacity INTEGER CHECK (capacity IS NULL OR capacity > 0),
  created_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'published'
    CHECK (status IN ('draft', 'published', 'cancelled', 'completed')),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_guild_events_starts
  ON guild_events(starts_at, status);

CREATE TABLE IF NOT EXISTS guild_event_rsvps (
  id BIGSERIAL PRIMARY KEY,
  event_id INTEGER NOT NULL REFERENCES guild_events(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL DEFAULT 'going'
    CHECK (status IN ('going', 'interested', 'cancelled', 'attended')),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(event_id, user_id)
);

CREATE TABLE IF NOT EXISTS guild_mentors (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  headline VARCHAR(180) NOT NULL,
  bio TEXT NOT NULL,
  expertise TEXT[] NOT NULL DEFAULT '{}',
  accepting_requests BOOLEAN NOT NULL DEFAULT true,
  max_active_mentees INTEGER NOT NULL DEFAULT 3 CHECK (max_active_mentees > 0),
  available_since TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS guild_mentorships (
  id BIGSERIAL PRIMARY KEY,
  mentor_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mentee_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL DEFAULT 'requested'
    CHECK (status IN ('requested', 'active', 'declined', 'completed', 'cancelled')),
  message TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  accepted_at TIMESTAMP,
  completed_at TIMESTAMP,
  CHECK (mentor_id <> mentee_id),
  UNIQUE(mentor_id, mentee_id)
);

INSERT INTO guild_achievements (key, name, description, icon, category, required_contribution, required_count, reward_title)
VALUES
  ('first_steps', 'Guild Initiate', 'Make your first verified community contribution.', '🛡️', 'progression', 'community_contribution', 1, 'Guild Initiate'),
  ('trusted_voice', 'Trusted Voice', 'Contribute ten constructive community actions.', '💬', 'community', 'community_contribution', 10, 'Trusted Voice'),
  ('drop_scout', 'Drop Scout', 'Participate in three product voting or pledge milestones.', '🎯', 'commerce', 'product_participation', 3, 'Drop Scout'),
  ('guild_guardian', 'Guild Guardian', 'Complete three guild events.', '⚔️', 'events', 'event_attendance', 3, 'Guild Guardian'),
  ('party_founder', 'Party Founder', 'Create your first guild party.', '🚩', 'parties', 'party_created', 1, 'Party Founder'),
  ('guiding_light', 'Guiding Light', 'Complete your first mentorship.', '🕯️', 'mentorship', 'mentorship_completed', 1, 'Guiding Light')
ON CONFLICT (key) DO NOTHING;

INSERT INTO guild_quests (key, name, description, icon, contribution_type, target_count, reward_points, reward_badge, cadence, sort_order)
VALUES
  ('welcome_guild', 'Enter the Guild Hall', 'Make one constructive contribution in the community.', '🏰', 'community_contribution', 1, 25, 'first_steps', 'one_time', 10),
  ('weekly_voice', 'Voice of the Guild', 'Contribute three useful posts or replies this week.', '📣', 'community_contribution', 3, 40, NULL, 'weekly', 20),
  ('weekly_drop_scout', 'Scout a Drop', 'Join two voting or pledge activities this week.', '🎯', 'product_participation', 2, 35, NULL, 'weekly', 30),
  ('weekly_gathering', 'Attend the Gathering', 'RSVP for or attend a guild event this week.', '🏟️', 'event_participation', 1, 30, NULL, 'weekly', 40),
  ('start_party', 'Raise a Banner', 'Create a guild party and invite members to gather around a shared interest.', '🚩', 'party_created', 1, 50, 'party_founder', 'one_time', 50),
  ('mentor_one', 'Guide a New Member', 'Complete one mentorship as a Guild Guide.', '🧭', 'mentorship_completed', 1, 75, 'guiding_light', 'one_time', 60)
ON CONFLICT (key) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  contribution_type = EXCLUDED.contribution_type,
  target_count = EXCLUDED.target_count,
  reward_points = EXCLUDED.reward_points,
  active = true;
