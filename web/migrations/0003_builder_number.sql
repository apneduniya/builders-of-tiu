-- The order people claimed in: "builder no. 4". Given once and kept, so it never moves when someone else leaves.
ALTER TABLE claims ADD COLUMN number INTEGER;
UPDATE claims SET number = (SELECT COUNT(*) FROM claims AS c WHERE c.claimed_at <= claims.claimed_at);
