# 0005: Snapshot v2: richer stats, rank history, mirrored avatars
- Status: accepted
- Date: 18 Dec 2026

## Context
The designed screens need data the v1 snapshot doesn't carry: weekly activity, the last 30 days, contribution totals and streaks, merged-PR and project counts, LeetCode difficulty split, contest rating, rank movement over 7 / 30 / 365 days, rank history for a chart, board-level totals, and profile photos. Adarsh wants real photos (GitHub, LeetCode, LinkedIn).

## Options considered
| Option | Pros | Cons |
|---|---|---|
| Hotlink avatar URLs | No work | Every visitor's IP goes to GitHub/LeetCode; slower; images can change or vanish |
| Mirror avatars at build, resized | Fast, private, stable | Small build step |
| LinkedIn photos | Adarsh asked for them | No API for profile photos; LinkedIn's terms forbid scraping; login walls. Not done |
| Rank history in a database | Queryable | ADR 0001 says no database in v1 |
| Rank history as dated JSON files | Fits ADR 0001; tiny | Grows by one small file a day (fine for years) |

## Decision
- **Snapshot v2** (`schema/snapshot.ts`, zod, shared with the site): per person adds `stats` (projects, outsidePRs, stars, contributions, activeWeeks, longestStreak, weekly[52], daily[30], languages), `lc` (easy, medium, hard, rating, contests, topPercent), `move` ({d7, d30, d365} per board), `history` (rank per board per day, last 365 days, sparse), `avatar` (local path). Adds `board` aggregates (counts per level, climbers, totals).
- **History:** after each run the pipeline writes `data/history/YYYY-MM-DD.json` with only `{id: {gh, lc}}` ranks. Movement and the rank chart read these files. No names in history files. When someone's GitHub username changes, their id is changed in every file, so their chart goes on.
- **Avatars:** pipeline downloads GitHub avatar, else LeetCode avatar, resizes to 96, 256 and (since 24 Dec 2026, for the photo opened large) up to 512 px WebP with sharp, and writes them to the site's public folder. Each is looked at again once a week, at most ten in one build, the longest ago first: a build is what every release waits for. No avatar → the site draws a gradient from a hash of the id.
- **Suppressed people** are removed from the snapshot, history and avatar folder.

## Consequences
- Good: the site makes no third-party requests at all.
- Bad: first run has no history, so movement shows "new" until 7 days of snapshots exist. We can backfill rough history from the commit calendar later if needed.
- Follow-up: threat model updated (avatars and history are public data, still allow-listed).
