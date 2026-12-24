-- The verified primary email GitHub shares when someone claims (docs/adr/0013). For Adarsh only: never on the site,
-- never in the snapshot, never sent to PostHog. Unclaiming deletes the row. Claims from before this stay empty.
ALTER TABLE claims ADD COLUMN email TEXT;
