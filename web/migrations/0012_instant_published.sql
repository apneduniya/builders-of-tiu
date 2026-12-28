-- When the live site first had someone who joined, written by the server's instant-join service (pipeline/src/instant.ts).
-- /api/new leaves them out from then on, so whoever is taken off the board later isn't new again. What was worked out for
-- them stays for their own open tabs (/api/me). NULL again makes someone new again; it goes with the row when they unclaim.
ALTER TABLE instant ADD COLUMN published_at TEXT;
-- Only the people who are new, so asking who they are never reads past everyone else's photo.
CREATE INDEX instant_new ON instant (github_id) WHERE data IS NOT NULL AND published_at IS NULL;
