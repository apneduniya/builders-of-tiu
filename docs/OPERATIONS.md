# Running the live site

For whoever runs buildersof.tech. To work on the code you need none of this: see [CONTRIBUTING.md](../CONTRIBUTING.md).

## Real data
```sh
cd pipeline && bun install && bun run all   # discover → fetch → build: writes data/public/ and the photos in web/public/avatars
```
It needs a GitHub token (`GITHUB_TOKEN`, or a signed-in `gh`). `data/` is git-ignored: `data/public/` is what the site is built from, `data/private/` holds candidates, evidence and hand confirmations, and never leaves the machine.

## Deploy
buildersof.tech is a Cloudflare Worker (ADR 0015, config `web/wrangler.site.jsonc`). **Merging to `main` is the deploy.** `scripts/deploy.sh`, started every two minutes by the user timer `tiu-leaderboard-deploy`, waits for the commit's checks on GitHub, builds it in a checkout of its own (`~/projects/tiu-leaderboard-live`, so nobody works in that folder), adds new database columns, deploys, and checks the live site. Then it brings the checkout the services run from (`~/projects/tiu-leaderboard`, which stays on `main`) up to date and starts them again. About four minutes in all; a change of docs alone deploys nothing.
```sh
journalctl --user -u tiu-leaderboard-deploy -n 50      # what it did
scripts/deploy.sh --now                                # don't wait for the checks, or try again after a failure
```
When the new site doesn't answer properly, the version before it comes back by itself, a WhatsApp says so, and that commit isn't tried again. To go back by hand: `cd web && bunx wrangler rollback -c wrangler.site.jsonc`, then revert on `main`. A database change must work with the old code too: only ever add.

Each deploy leaves its own copy of every page in the bucket `builders-of-tiu-cache`, about 475 MB. Once the live check has passed, `web/scripts/old-builds.ts` deletes the copies of builds that are not live, were not live just before, and have had no new file for 24 hours. If it isn't sure which those are it deletes nothing, and whatever goes wrong there, the deploy stands. You can still go back further than that: the pages are drawn again, so first visits are slow for a while. To see what would go, without deleting anything: `cd web && bun scripts/old-builds.ts --bucket builders-of-tiu-cache --site https://buildersof.tech` (needs `CLOUDFLARE_API_TOKEN`).

A browser that already has an answer gets a short "nothing changed" (304) instead of the whole of it (ADR 0015). If that ever goes wrong (someone keeps seeing an old page, or `sent without comparing` fills the Worker's log), turn it off. Everything is sent whole again within a minute or so, without a deploy, and it stays off through later ones until the secret is deleted:
```sh
cd web
echo 1 | bunx wrangler secret put SEND_WHOLE -c wrangler.site.jsonc   # off
bunx wrangler secret delete SEND_WHOLE -c wrangler.site.jsonc         # on again
```

If pages look out of date or fail after a release, the look in storage before Next starts (`newestPage`, ADR 0015) can be turned off without a deploy, and stays off through later ones. Pages are then right but slower after a release. `delete` in place of `put` turns it on again:
```sh
cd web && echo off | bunx wrangler secret put NEWEST_PAGE -c wrangler.site.jsonc
```

`scripts/switch.sh pages` is for an emergency on Cloudflare's side: the old static site answers, as it was on 26 December 2026.

## Claimed profiles
Students can claim their profile by signing in with GitHub (spec: `docs/specs/claim-profile.md`). The claim API is in `web/functions/` (shared code in `web/server/`), part of the same Worker, with one D1 database (`web/migrations/`). It is switched off until the site is built with `NEXT_PUBLIC_CLAIMS=1`.
```sh
cd web
wrangler d1 migrations apply builders-of-tiu --remote -c wrangler.site.jsonc     # database schema; a deploy does it too
wrangler secret put GITHUB_CLIENT_ID -c wrangler.site.jsonc                      # from the GitHub OAuth app
wrangler secret put GITHUB_CLIENT_SECRET -c wrangler.site.jsonc
wrangler secret put SESSION_KEY -c wrangler.site.jsonc                           # 32+ random characters; a new one signs everyone out
wrangler secret put RELEASE_KEY -c wrangler.site.jsonc                           # 32+; the watcher signs releases with it
# phase 3 (verified private work, ADR 0008): GITHUB_APP_ID and GITHUB_APP_PRIVATE_KEY (PKCS#8 PEM) as secrets too,
# the same id plus ~/.secrets/tiu-github-app.pem on the VPS, and NEXT_PUBLIC_GITHUB_APP_SLUG in data/private/site.env
bun run worker:fixture && bun run e2e:claims      # the whole flow against a mock GitHub and LeetCode
```
The watcher exports the claims to `data/private/claims.json`, finishes LeetCode checks the site couldn't reach LeetCode for, and releases when something changed (`data/private/claims-pending.json` stays until it is live). The build treats claims like hand overrides, so they never change a score.

## The watcher (ADR 0015)
Keeps the site minutes behind GitHub and LeetCode (`pipeline/src/watch.ts`). It is the user service `tiu-leaderboard-watch`: it starts with the server and starts again if it stops. After a release it also opens the profiles that changed, and after a deploy all of them (the ones people open first, the rest after 15 minutes), so visitors get them ready-made (`web/scripts/ready.ts`; `ready:` lines in its log). To have every profile and every other page that is kept drawn again, delete `data/cache/pages-builders-of-tiu-data.json` and wait for the next release.
```sh
systemctl --user status tiu-leaderboard-watch
journalctl --user -u tiu-leaderboard-watch -f      # each line: who changed, whether it went live, how long it took
systemctl --user kill --kill-whom=main -s SIGUSR1 tiu-leaderboard-watch   # a round now, after a change by hand in data/private
```
It asks GitHub who pushed in small looks: a question about 50 people every 7 seconds (ADR 0015). When GitHub refuses, or 4 of 10 questions are slow or get no answer, it goes back to one look at everyone every 2 minutes, by itself. That lasts 15 minutes, and longer each time it happens again soon after, up to 4 hours. Its log says what went wrong and for how long (`1 refused, of 6 questions to GitHub: looking at everyone at once for 15 min`), then `small looks again`. A look at everyone that has trouble says so too (`look at everyone: 1 refused, of 18 questions to GitHub`); that doesn't keep small looks away. **To turn small looks off**, no deploy needed: put `SMALL_LOOKS=off` in the file its `EnvironmentFile` names and run `systemctl --user restart tiu-leaderboard-watch`. Its log then says `looking at everyone at once`. Take the line out and restart to turn them on again.

Which site it feeds is in the file its `EnvironmentFile` names: `RELEASE_SITE`, `RELEASE_BUCKET`, `SITE_DB_ID`, `RELEASE_KEY` (the Worker's secret of the same name) and `PICTURES_DIR`. `QUIET=1` stops its WhatsApp messages: right for the preview, to be left out for the live site.

**Someone who joined fell out of a release by mistake?** The next release usually has them again. Until then this shows them on the board as someone new, with the score from when they joined:
```sh
cd web && bunx wrangler d1 execute builders-of-tiu --remote -c wrangler.site.jsonc --command "UPDATE instant SET published_at = NULL WHERE github_id = (SELECT github_id FROM claims WHERE login = 'their GitHub name')"
```

### Short fetches
After a push the watcher reads only the repos that moved again and keeps the rest (ADR 0015). It looks after that itself (`pipeline/src/short.ts`), so nothing here has to be watched or done:
- **It checks**: some short fetches get a full one right after them (the first 10 after a change to the code that fetches, then 1 in 10 for a day, then 1 in 50), and everyone's full fetch within about 7 hours checks what was kept.
- **A mistake** is put right at once with the full answer, and that person is fetched in full for a week. After mistakes with 3 people within a week, everyone is, for a week. Then it starts over, with the first 10 checked again.
- **A check that fails** (GitHub doesn't answer, or not within a minute) changes nothing, and the next short fetch is checked instead. When it fails for 5 people in a row, everyone is fetched in full for a day.

Fetched in full is how it was for everyone before 28 Dec 2026: slower, but nothing is kept that could be wrong. To see what it did:
```sh
journalctl --user -u tiu-leaderboard-watch --since today | grep "check:"      # only mistakes: grep "SHORT FETCH"
```
- `check: SHORT FETCH WRONG for 1 of 3 (commits, languages). ...`: which fields weren't right, never whose. `commits` for one person is most likely an email address they added to GitHub, which makes old commits theirs.
- `check: SHORT FETCHES ARE OFF until ...`: everyone is fetched in full until then, also after a restart or a deploy. The watcher's first line says it too.
- Who and since when is in `data/cache/short-fetch.json`. After a fix, delete that file to turn them on again right away.
- **To turn them off for good**, no deploy needed: put `SHORT_FETCH=off` in the file its `EnvironmentFile` names and run `systemctl --user restart tiu-leaderboard-watch`. Its log then starts with `watching, everyone fetched in full (SHORT_FETCH=off)`. Take the line out and restart to turn them on again.

## Links Google warns about
- Before every release the watcher asks Google Safe Browsing about every outside link (`pipeline/src/safe-links.ts`, key `SAFE_BROWSING_API_KEY` in `~/.secrets/agent.env`). A flagged link and the picture of that site stay off the site until Google clears it. Scores don't change.
- To leave out a site by hand, add its host name to the list in `data/private/unsafe-links.yaml` and send the watcher `SIGUSR1`.
- Screenshots of brand copies (a Netflix or Spotify clone) are never shown: on our address they look like phishing pages. The project card stays.
- If Google flags buildersof.tech itself, Search Console > Security issues says so. Fix the cause first, then request a review there.

## Projects on /projects (ADR 0018)
People add them, and `pipeline/src/pick.ts` adds the ones that fit, after each look at projects (every 30 minutes). A WhatsApp comes with each new one, with its link. To take one down for good (it can't be added again):
```sh
cd web && bunx wrangler d1 execute builders-of-tiu --remote -c wrangler.site.jsonc --command "INSERT INTO projects (repo, github_id, person_id, data, off, added_at, updated_at) VALUES ('owner/name', '', 'their id on the site', NULL, 2, datetime('now'), datetime('now')) ON CONFLICT(repo) DO UPDATE SET data = NULL, off = 2, updated_at = datetime('now')"   # the repo in lower case
```
The pages follow with the next release, a few minutes later. `off = 1` instead lets its maker add it again.
- **Why something isn't there**: `data/private/picks.json` has the verdict on each. `bun src/pick.ts owner/name` in `pipeline/` reads one again. It uses the model proxy on this server (`CLIPROXY_KEY`); `PICK_MODEL` names another model.
- **Links** are checked with Google before they are saved (Worker secret `SAFE_BROWSING_API_KEY`), and before every release.

## Cheers and comments (ADR 0019)
New and reported comments come by WhatsApp within five minutes; a reported one with its id. To take one down, answers and all:
```sh
cd web && bunx wrangler d1 execute builders-of-tiu --remote -c wrangler.site.jsonc --command "DELETE FROM comments WHERE id = '<id>' OR parent = '<id>'; DELETE FROM reports WHERE comment = '<id>'"
```
The page is drawn again when someone next comments there, or with the maker's next change; to have it at once, delete it on the page as its maker, or deploy.

## Visits, PostHog and search
- **Visit counts** (whole site and each profile) are kept in D1 (`web/functions/api/visit.ts`). See them with `scripts/visits.sh`. Only the published `SITE_URL` counts, never dev, previews or tests.
- **PostHog** is off until `NEXT_PUBLIC_POSTHOG_KEY=phc_...` is in `data/private/site.env`. It records every visit: pages, clicks, scroll depth, heatmaps and a replay (ADR 0013). In the PostHog project, turn on *Session replay* (nothing is recorded without it) and *Discard client IP data*. For an EU project, set `POSTHOG_HOST=https://eu.i.posthog.com` as a variable of the Worker.
- **Which channel works**: links from the Share buttons carry `utm_source=share` and README badges `utm_source=readme`; WhatsApp doesn't say it sent someone, so an untagged link counts as direct. *Sources that bring builders* on the PostHog *Launch* dashboard shows, per week and source, how many visitors connected GitHub and how many came back another day. Judge a channel by those two, not by visits.
- **Who claimed**, with the email GitHub shared: `scripts/claimers.sh`. The addresses are only in D1, never in PostHog.
- **Search**: `/sitemap.xml`, `/robots.txt`, canonical addresses and structured data are drawn from the release. When the domain changes, change it in `scripts/deploy.sh` and add the new site in Search Console.
- **IndexNow**: once an hour the watcher tells Bing and the other search engines that take part which pages are new, changed or gone (`web/scripts/indexnow.ts`; `search engines told:` in its log). Google doesn't take part. A page that only changed is reported once a week at most. The key is public, in `web/public/<key>.txt`; for another one, change that file's name and content and `KEY` in the script. To see what would be reported, without reporting it: `cd web && bun scripts/indexnow.ts --bucket builders-of-tiu-data --site https://buildersof.tech --dry`.
