-- What someone who just joined sees until the next publish has them: their public name, photo, score and rank, worked out
-- by the server's instant-join service (pipeline/src/instant.ts). Shown only to them, by /api/me. data is NULL when there is
-- nothing to show (already on the board, or not listed). Deleted when they unclaim.
CREATE TABLE instant (
  github_id TEXT PRIMARY KEY,            -- GitHub node id
  at TEXT NOT NULL,
  data TEXT                              -- JSON, see the Instant type
);
