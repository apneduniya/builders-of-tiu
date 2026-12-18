-- Tier 2 of claimed profiles (ADR 0008): the GitHub App installation a student chose for verified private work.
ALTER TABLE claims ADD COLUMN app_installation_id INTEGER;
ALTER TABLE claims ADD COLUMN app_installed_at TEXT;
