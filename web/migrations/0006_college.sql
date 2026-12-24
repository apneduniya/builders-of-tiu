-- The college someone gives when they join. Another college than TIU is kept with status 'other' and never listed;
-- the email is only for those, so Adarsh can tell them if their college gets a board (docs/adr/0013).
ALTER TABLE join_requests ADD COLUMN college TEXT;
ALTER TABLE join_requests ADD COLUMN email TEXT;
