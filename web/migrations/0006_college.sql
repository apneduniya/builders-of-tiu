-- The college someone gives when they join, for our own overview: it isn't shown on the site (docs/adr/0013).
ALTER TABLE join_requests ADD COLUMN college TEXT;
