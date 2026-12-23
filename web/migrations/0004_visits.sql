-- Visit counts (THREAT-MODEL.md 3e). Totals per page and day; no IP, no account, no cookie.
CREATE TABLE visits (
  day TEXT NOT NULL,                     -- YYYY-MM-DD in India
  page TEXT NOT NULL,                    -- '*' the whole site, 'u/<id>' one profile
  views INTEGER NOT NULL DEFAULT 0,
  visitors INTEGER NOT NULL DEFAULT 0,   -- different browsers that day (approximate)
  PRIMARY KEY (day, page)
);
-- Who was already counted today: a keyed hash that changes every day. Rows go after a day.
CREATE TABLE visit_seen (
  day TEXT NOT NULL,
  page TEXT NOT NULL,
  who TEXT NOT NULL,
  PRIMARY KEY (day, page, who)
);
