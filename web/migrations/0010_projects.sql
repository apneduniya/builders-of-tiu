-- Projects people add to /projects themselves (ADR 0018). One row a repo, so two people can't add the same one.
CREATE TABLE projects (
  repo TEXT PRIMARY KEY,                 -- owner/name in lower case
  github_id TEXT NOT NULL,               -- who added it, and the only one who can change it
  person_id TEXT NOT NULL,
  data TEXT,                             -- what they said and what GitHub says, as JSON (pipeline/src/submitted.ts)
  off INTEGER NOT NULL DEFAULT 0,        -- 1 its maker took it down, 2 we did: it can't be added again
  added_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX projects_by ON projects (github_id);
