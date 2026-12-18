-- Claimed profiles (docs/specs/claim-profile.md §4). Aggregates and settings only:
-- no tokens, no email, no name from GitHub, no IP addresses.
CREATE TABLE claims (
  github_id TEXT PRIMARY KEY,            -- GitHub node id
  person_id TEXT NOT NULL UNIQUE,        -- the site's profile id
  login TEXT NOT NULL,                   -- GitHub username at claim time
  claimed_at TEXT NOT NULL,
  consent_version TEXT NOT NULL,
  adult_confirmed_at TEXT NOT NULL,      -- self-declared 18+
  class_of INTEGER,
  dept TEXT,
  linkedin TEXT,
  leetcode TEXT,
  leetcode_verified_at TEXT,
  hidden INTEGER NOT NULL DEFAULT 0,
  v INTEGER NOT NULL DEFAULT 1,          -- session version: bumping it signs out every device
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX claims_leetcode ON claims (lower(leetcode)) WHERE leetcode_verified_at IS NOT NULL;

CREATE TABLE lc_challenges (
  github_id TEXT PRIMARY KEY,
  handle TEXT NOT NULL,
  code TEXT NOT NULL,
  expires_at INTEGER NOT NULL,           -- unix seconds
  queued INTEGER NOT NULL DEFAULT 0      -- 1 when LeetCode couldn't be reached; the server job checks it
);

CREATE TABLE join_requests (
  github_id TEXT PRIMARY KEY,
  login TEXT NOT NULL,
  class_of INTEGER,
  dept TEXT,
  created_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' -- pending | approved | declined
);

CREATE TABLE rate (
  key TEXT NOT NULL,                     -- bucket + hashed IP (salted per day) or account id
  win INTEGER NOT NULL,                  -- hour number
  count INTEGER NOT NULL,
  PRIMARY KEY (key, win)
);
