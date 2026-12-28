# 0015. Pages are drawn when their data changes

Date: 25 Dec 2026. Status: accepted; buildersof.tech moved on 26 Dec 2026. Replaces 0001, and the "static export" part of 0003.

## Context
The site was files (`output: "export"`). Any change, even one student ticking one project, waited for the hourly job and then 3,112 pages (7 min), the browser tests (6 min) and an upload (2 min). Every feature that shouldn't wait grew its own way round it: `/api/new`, the instant-join service, the reload logic.

## Decision
- **Next draws pages on a Cloudflare Worker** (OpenNext adapter) when someone first asks for one, and keeps it until what it shows changes (ISR). 36 pages are drawn at build time instead of 3,112.
- **A release is one immutable file.** The pipeline uploads `releases/<version>.json` to R2 and asks the site to switch (`/internal/release`, signed). Ranks only make sense together, so a page never mixes two releases. No answer from R2 is given up on after 5 s for a question and 20 s for an upload, plus the time its size takes at 50 KB a second, and asked for again (`web/scripts/bucket.ts`). When R2 won't say what is live, nothing is released, because then nobody can tell whether people went missing.
- **What owners change about themselves is read from D1** when a page is drawn (`web/src/lib/edits.ts`), and saving redraws the pages that show it.
- **Tags say what redraws a page** (`web/src/lib/release.ts`): `release` for every page and list that isn't kept longer (below), `owner:<id>` for one person's own pages and share images, `frame` for the star count and the footer. They take effect at once: whoever asks next waits a second or so for the new page. A release draws the two boards itself before it tells the open tabs, and then, one at a time, the lists behind the board's filters, search and settings; after a deploy or a `frame` change, the two pages someone joining goes through, `/claim/join/` and `/welcome/`; and last `/activity/`, `/projects/` and `/students/` (`goLive` in `web/worker.ts`). Cloudflare gives the ones after the answer 30 seconds; what isn't drawn by then waits for whoever asks. (Until 27 Dec 2026 a release let the old page be shown for five minutes more. A tag has one expiry time, so each release put it off again, and pages hours old were handed out.)
- **Only our own tags are asked about** (`web/server/tag-cache.ts`). Next also marks each page with its address, which only `revalidatePath` sets, and nothing here calls that. Asking anyway was half of the Durable Objects a visit waited for: a profile or the board now waits for 2, not 4. So `revalidatePath` redraws nothing on this site, and says so in the Worker's log.
- **The tags are asked near the Worker, not the visitor** (`web/server/tag-cache.ts`). Many visitors in Asia are answered from Marseille or Paris, which then waited for the copy of the tags in Asia; western European data centres now ask Europe's. Every save is still written to all six copies before it is done.
- **Only pages are stored** (`web/server/page-cache.ts`). A tag gets onto a page through Next's `unstable_cache`, which also kept a tiny file per tag that nobody read, and looked it up for every page drawn. The page cache now keeps none of these, so a cached `fetch` on the server wouldn't be kept either.
- **A ready page is answered from storage** (`newestPage` in `web/server/page-cache.ts`). After a release, every place that didn't draw the new page still has the old one nearby. The adapter threw that copy away and started Next, which found the new page in R2. Now R2 is read at once and Next isn't started. A page nobody has drawn yet is noted for that visit, so Next draws it without reading the old one again. A page that was just drawn is put nearby at once, not after it is stored, or those who ask in between would draw it again. `NEWEST_PAGE=off` turns this off (`docs/OPERATIONS.md`). Visits at the same moment each read R2: sharing one read was tried, and a read that never answers then fails for everyone after it too.
- **A profile is kept until something on it changes.** Everything it shows is worked out by one pure function (`web/src/lib/profile.ts`). The page draws from that and from nothing else (a test holds it to that), and `web/scripts/release.ts` compares it with the live release and names the profiles that differ. Measured over 40 releases on 27 Dec 2026: 286 pages redrawn instead of 24,240. An open profile asks `/pages.json` whether it is one of them.
- **So are a few shared pages:** `/method/`, `/hackathons/`, each hackathon's own page with its share image, and `/coding-at-tiu/`. `web/src/lib/shared-pages.ts` works out what each shows, and `release.ts` names the ones that differ (tag `page:<address>`; `shared` is all of them at once). A new time alone changes none of them, only what follows from it: applications have closed, a hackathon is over, the day the numbers are from. When it isn't sure, all of them are drawn again: no release to compare with, codes that couldn't be worked out, a deploy, or a watcher from before this. A page being drawn in the very second of the switch can come out as it was and be kept, so what one release changes, the next one names again. Pages that owners' saves change stay on `release`.
- **Changed profiles are drawn before anyone asks** (`web/scripts/ready.ts`, run by the watcher): the few a release changed at once; after a deploy, first those opened in the last 7 days or claimed, and the rest once the build has been live for 15 minutes, because many deploys are replaced sooner than that. Each profile is opened so rarely that most visitors used to be the first after a release: on 27 Dec 2026, 78% of 324 visits waited 1 to 2 seconds for the page to be drawn. Their projects' pages go out of date with the profile and are opened with it.
- **Nothing new, no release.** The watcher compares what the site would show, without the times it was made. An event of today keeps the time it was first seen, or every look at the day would make a new feed: that was 27 of those 40 releases.
- **A browser asks before it shows its own copy** (`web/src/lib/browser-copy.ts`). Next's caching rule is written for a CDN, and browsers follow its second half: for a month they could show an old copy first and check afterwards. (Until 27 Dec 2026 they did. Someone coming back got yesterday's page, and a copy from before a deploy made the page load itself again.) Two things may be an hour old and are kept that long without asking: a README badge and the RSS feed.
- **What a browser already has isn't sent again.** The Worker names every answer by its contents and says "nothing changed" (304) when the browser has that one. A page's name also holds the deploy's, so new code always sends the page again. The board changes with nearly every release and rarely gets this; profiles, photos, badges and share images do.
- **An open tab never reloads by itself.** Next answers a refresh that fails, or that comes from newer code, with a full load, so the tab asks `/version.json` first. Without an answer it waits. When the code is new it stays as it is, numbers included, and the next link brings both.
- **Pictures** come from R2 through the Worker, so a new photo needs no deploy.
- **An open tab downloads a release once, and whole.** It downloads the page's data itself and gives it to Next once all of it is here (`web/src/lib/page-data.ts`): Next draws from a half answer, and a line cut in the middle took the page away. One download at a time, however slow: until 28 Dec 2026 the tab asked again on top of an answer that took more than 2 seconds.
- **A deploy is for code only**, and ends by redrawing everything from live data.

## How fresh each thing has to be
| What | Needs | How |
|---|---|---|
| Picked projects, year, department, LinkedIn, blue tick, unclaiming | At once, for everyone | Read from D1, page redrawn on save |
| Joining the board | Seconds | Instant-join service, then a release |
| Linking or removing LeetCode, verified private work | Seconds to a minute: the score changes | The watcher sees the row change, scores that person, releases. GitHub is asked only about someone who just joined and for picked repos we don't have: the rest of what we have from it is used whatever its age, and refreshed in its own turn |
| Taking someone off | Seconds | A release |
| Score, rank, level, podium, "around you", the field drawing | Minutes, and an open tab should move | The watcher, then a live push |
| Activity feed, "Lately at TIU", "Recently", the new-events count | Minutes, and an open tab should move | The same |
| Calendar, streaks, this week | Minutes | Comes with the person's refetch |
| Stars on the Star button | Minutes | The watcher |
| Share images, README badge | When their numbers change | Same tags; GitHub keeps its own copy of a badge for up to an hour |
| Search, A to Z, sitemap | With each release | Same release |
| Pictures of picked projects | Minutes | Taken in the background; the card shows a drawn cover until then |
| Every project's picture, live link and tools | Once a week each | The 20 looked at longest ago, every half hour, so many that are due together never make one long run |
| Name, photo, bio, links found on GitHub | Hours | Rolling refresh |
| Climbers, "moved up", history | Daily: they compare days | Daily |
| Points that fade with age | Daily | Everyone is scored again, nothing is fetched |
| New students, hackathons | Daily | Their own small jobs |
| How scoring works | When it changes | A deploy |

## Next: no more big sync
One bulk query asks GitHub about all 832 accounts (latest push, merged PRs, repos, top stars) for 17 of 5,000 hourly points, in about 26 s. LeetCode answers for 50 people per request. So a watcher asks every two minutes and refetches only who changed. What it can't see (names, bios, new links) comes from a rolling refresh of a few people a minute, oldest first, instead of everyone at once four times a day.

**After a push, only the repos that moved are read again** (`pipeline/src/fetch.ts`, 28 Dec 2026). A fetch used to count someone's commits in every repo and read up to 100 commits in 15 of them, for one push. Now every repo is still listed, for its stars, description and so on, and the commits and languages are read only where the last push, or GitHub's list of their days, is another than last time. It gives the same as a full fetch: 149 repos took 9 questions and 3 s instead of 29 and 14 s. Whatever isn't sure is read again: a count GitHub couldn't give, a repo pushed to within 10 minutes of the last fetch, days that leave the year. What GitHub changes without a push (another default branch, an old commit that became theirs, a star from an account that has repos by now) waits for the rolling refresh, which always asks for everything, as do a new person's first fetch and a fetch by hand. It goes by when someone was last asked about in full (`fullAt`), so whoever pushes all day still gets their turn. Short fetches are checked, by a full one right after some of them and by everyone's next full one. A mistake is put right at once and that person is fetched in full for a week; after three people in a week, everyone is (`pipeline/src/short.ts`, [OPERATIONS](../OPERATIONS.md)). With these checks the 149 repos take 9.6 questions a push on average, and 12 to 17 on the first day.

## Considered
- **Partial prerendering (Cache Components):** suits pages that differ per visitor. Ours are the same for everyone, and "you" is added in the browser. On Cloudflare it still returns incomplete pages and 500s (opennextjs-cloudflare #1318, #1450, #1558). Revisit when #1318 lands.
- **Vercel:** the best support for all of this, but the free team was paused in November for its CPU use, and D1 and sign-in would have to move.
- **`next start` on the VPS:** simplest, but one shared machine in France, far from Kolkata.
- **Scores as rows in D1:** ranks change together, so readers could see half an update.
- **vinext:** Cloudflare prefers it for new apps; its own README advises caution in production.

## Consequences
- Good: an edit reaches everyone on the next page load; publishing data takes seconds; the 20,000-file limit of Pages no longer matters.
- Bad: a Worker now runs for every page, so there is a server to watch, and costs grow with visits (Workers Paid, already on the account).
- Data no longer passes the browser tests on its way out, so the pipeline's own checks (schema, private data, a sane number of people) are what stops a bad release.
- One small patch to `@opennextjs/aws` (`web/patches`): it takes the lock file's folder for the project's root, and ours is one up.
