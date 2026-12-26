-- What the picked projects' cards say (name, description, stars, language, site), read from GitHub when they are picked, so
-- the profile shows them at once instead of with the next release (ADR 0015). Goes with the claim when they unclaim.
ALTER TABLE claims ADD COLUMN pin_cards TEXT;
