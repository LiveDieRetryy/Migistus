CREATE TABLE IF NOT EXISTS guild_proposals (
  id SERIAL PRIMARY KEY,
  title VARCHAR(180) NOT NULL,
  description TEXT NOT NULL,
  proposal_type VARCHAR(40) NOT NULL DEFAULT 'suggestion',
  created_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  opens_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  closes_at TIMESTAMP NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'passed', 'rejected', 'withdrawn')),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_guild_proposals_status_closes
  ON guild_proposals(status, closes_at);

CREATE TABLE IF NOT EXISTS guild_proposal_votes (
  id BIGSERIAL PRIMARY KEY,
  proposal_id INTEGER NOT NULL REFERENCES guild_proposals(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  choice VARCHAR(10) NOT NULL CHECK (choice IN ('yes', 'no')),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(proposal_id, user_id)
);
