-- Cheers and comments on projects (ADR 0019). `repo` is owner/name in lower case, as in `projects`.
CREATE TABLE cheers (
  repo TEXT NOT NULL,
  github_id TEXT NOT NULL,
  note TEXT,                             -- one of the notes in pipeline/src/talk.ts, or nothing
  at TEXT NOT NULL,                      -- a cheer counts in the week and month it was given
  PRIMARY KEY (repo, github_id)          -- one each
);
CREATE INDEX cheers_by ON cheers (github_id);
CREATE TABLE comments (
  id TEXT PRIMARY KEY,
  repo TEXT NOT NULL,
  parent TEXT,                           -- the comment it answers; answers aren't answered
  github_id TEXT,                        -- NULL once it is gone and only its place is kept
  text TEXT NOT NULL,
  at TEXT NOT NULL
);
CREATE INDEX comments_on ON comments (repo, at);
CREATE INDEX comments_by ON comments (github_id);
CREATE TABLE reports (
  comment TEXT NOT NULL,
  github_id TEXT NOT NULL,
  at TEXT NOT NULL,
  PRIMARY KEY (comment, github_id)
);
