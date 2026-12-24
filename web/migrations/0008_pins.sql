-- The projects an owner picked for their profile: a JSON list of their own repos' names, in the order to show them.
-- NULL means the site chooses (ADR 0014). Goes with the claim when they unclaim.
ALTER TABLE claims ADD COLUMN pins TEXT;
