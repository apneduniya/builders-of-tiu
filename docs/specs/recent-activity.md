# Spec: Recent activity ("What TIU shipped")

Status: draft, decisions taken 22 Dec 2026 (see Decisions). Nothing built yet.

## What Superteam actually does (read from SuperteamDAO/earn, 22 Dec 2026)

- **Recent Earners** (`src/features/home/components/RecentEarners.tsx`, API `app/api/homepage/recent-earners`): the last 30 winning submissions worth at least $200 from public, announced listings. Each row shows the avatar, the name, the listing title and the amount with its token, and links to the profile. The list is tripled and scrolled with `requestAnimationFrame`, pauses on hover, and fades out at the top and bottom. It is cached for 24h.
- **Recent Activity** (`RecentActivity.tsx`, API `homepage/feed`): the last 5 submissions. Each row shows a name, @username, a short time ago ("2h") and a verb ("just submitted a bounty", "just won a hackathon track", "just added a personal project"). There is no subject in the row; the image is a random fallback OG picture, and every row links to `/earn/feed?filter=new`. It is cached for 5 minutes.
- **Feed page** (`features/feed`): cards for submissions, wins, personal projects and grants. It has likes and comments, a **new / popular** switch, and a time filter on popular (this week / month / year).

What we take from this:
- **Keep a threshold.** Their earners list only shows wins of $200 or more. Our version is "only events that pass the scoring filters".
- **Each row needs a subject.** Their activity rows say "just submitted a bounty" without saying which one, and every row goes to the same page. Ours name the repo or PR, and the person goes to their profile.
- **No marquee.** Their earners list scrolls on its own, which breaks under reduced motion and confuses screen readers. A static list fits our accessibility bar.
- **Keep "popular" for later.** Their popular sort runs on likes. We have no likes and no accounts for most people. A substitute (stars on the PR's repo, or "most viewed") can wait.

## Why

Superteam Earn keeps a "Recent Earners" list in its sidebar (avatar, name, amount, what they won, slowly scrolling) and a full `/earn/feed` page (submissions and wins, new/popular). It works for three reasons:

1. **The site looks alive.** Visitors can see that other people are doing things on it right now.
2. **It shows that winning is possible.** Each item is a small "someone like you did this".
3. **Every item links somewhere.** People open profiles, and those profiles get shared.

The board doesn't have any of this. It gets rebuilt once a day and looks the same between visits. Students come in through a shared link, find their rank and leave. A feed gives them a reason to come back tomorrow and something new to post in the WhatsApp groups.

**What we have to show.** The first estimate (22 Dec) said "10 to 20 items a day". That was wrong: it counted PRs by opening date, included self-merged team PRs, and included Adarsh's own PRs into private repos. Measured with the real filters on 22 Dec 2026, after refetching the 70 people with recent work:

| Event (last 30 days, listed people) | Count |
|---|---|
| PRs merged by someone else into public repos | 2 (another 13 were self-merged into team repos; not shown) |
| New projects that pass the project filter | 19 |
| …shipped with a live link | 6 |
| Profiles claimed | 1 |

That's about 28 events a month, roughly one a day. The feed is honest but thin for now, so phase 2 events (level ups, LeetCode milestones, star milestones) matter more than first thought.

## Principles (from PRODUCT.md, applied here)

- **Honest about freshness.** The data refreshes four times a day. Group items as "Today", "Yesterday" and "This week". Don't use "live", "x min ago", tickers or presence counts.
- **Fair before flashy.** An event only goes in the feed if it already passes the scoring filters: repos that pass the project filter, PRs merged by someone else, stars after the star-rate check. Commit counts and streak padding never appear. A feed that rewards volume becomes the farming incentive ADR 0006 was written to stop.
- **Only good news, never shaming.** Rank drops, people who lost a level and people who went quiet are never shown.
- **Respect the people listed.** People are listed from public data without signing up, so the feed must honour `suppress.yaml`, and a claimed profile can switch its own events off (see Settings).

## Event types (v1)

Each event has a name, a pixel icon from the existing grid, one line of text and a link. The text is plain and factual and says what the work was.

| # | Event | Source | Example line | Link |
|---|---|---|---|---|
| 1 | **Merged PR** into someone else's repo | `prs[]` (add `mergedAt` to the query; we only fetch `createdAt` today) | Mohak got a PR merged into **Fenon-Robotics/fen-platform**: "Add Perception's live camera" | the PR |
| 2 | **Shipped** a new project with a live link | repo `createdAt` within 7 days, passes the project filter, `homepageUrl` set | Riya shipped **notes-app**, live | the live link, with the repo as a second link |
| 3 | **New project** (passes the filter, no link yet) | same | Arnab started **mnist-knn** (Python) | the repo |
| 4 | **Levelled up** | diff of level between snapshots | Sneha reached **Builder** on GitHub | profile |
| 5 | **LeetCode milestone** (100, 250 or 500 solved, first hard, new contest rating band) | diff of `lc.solved` / rating | Sahil passed **250 solved** | profile, LeetCode tab |
| 6 | **Joined** (claimed their profile) | claims D1 export | Debayan claimed their profile | profile |
| 7 | **Star milestone** on own repo (10, 50, 100; star-rate checked) | repo stars diff | **quixz/cli-tool** reached 50 stars | the repo |

Left out on purpose: rank climbs (see Decisions), single LeetCode solves (too frequent and look like padding), commit streaks, follower counts, and "new on the board" for people who didn't claim (being listed by our crawler is not an achievement and would draw attention to people who never opted in).

**Ranking within a day:** merged PR > shipped > level up > milestone > new project > joined. Show at most 2 items per person per day so one prolific person doesn't fill the feed.

## Where it appears (maxing out the surface)

1. **Home and board rail: an "Today at TIU" card.** It goes above `LevelsCard` and replaces the 5-name list in `WeekCard`. It shows 6 items with a "See all" link. This card is our version of Superteam's "Recent Earners", and it's the most valuable placement.
2. **`/activity` page.** The full feed, with 30 days of history grouped by day. Filter chips: All, Shipped, Merged PRs, Level ups, LeetCode. Filters live in the URL through `nuqs`, so a link to a filtered view can be shared.
3. **Profile "Recent" strip** on `/u/[id]`, showing that person's last 5 events above the calendar. This turns the profile from a scoreboard into proof of work and matches the tagline "proof of what you built".
4. **Weekly digest card** (deferred, Adarsh 22 Dec 2026: later, not now). `/activity/week/2026-w52` is a static page with an OG image ("This week at TIU: 18 projects shipped, 8 PRs merged, 4 level ups"). This is the shareable item for the WhatsApp groups and LinkedIn. It uses the same OG pipeline as profiles.
5. **Per-event share link** (phase 2). `/u/[id]?e=<eventId>` would give an OG card for one event ("I got a PR merged into X"). This gets students posting their own wins, which brings in visits from shared links (a success metric in PRODUCT.md).
6. **RSS / JSON feed** (`/activity.xml`). It's cheap to add and lets the club WhatsApp bots or a Discord channel repost it.

## Data and pipeline

- **New file: `data/public/activity.json`**, holding the last 30 days of events, newest first, at about 40 KB. `build.ts` writes it next to `snapshot.json`.
  ```ts
  type Event = { id: string; date: string; person: string; kind: EventKind;
                 title: string; repo?: string; url?: string; value?: number; board?: "github" | "leetcode" };
  ```
  `id` is a hash of `person+kind+subject`, so re-running the same day never duplicates an event.
- **Where events come from:**
  - **Dated events** (PRs, new repos) come straight from `people.json` dates.
  - **Diff events** (level up, milestones, stars) come from `pipeline/src/feed-state.ts`. Each run saves a small private `data/history/state/YYYY-MM-DD.json` holding each listed person's level per board, LeetCode solved, hard and rating, and stars per public repo (with the stargazer sample's share applied, at 5 or more). The feed compares consecutive days and is recomputed from these files on every run, like everything else. The rules:
    - **Firsts only.** A mark counts the first time a person reaches it, so dipping and coming back says nothing. Someone newly listed has no event, and a repo that wasn't tracked the day before has none either.
    - **Level-ups are skipped on any day the scoring version changed, or when more than 10% of people (at least 5) level up at once.** That's a rule change, not work.
    - **Marks:** solved 50, 100, 250, 500, 1000; a first hard problem; contest rating 1500, 1800, 2000, 2200; stars 10, 25, 50, 100, 250, 500.
    - **Events start after two daily runs** with state files. Nothing can be backfilled, because older days only kept ranks.
  - **The feed is rebuilt from the raw data on every run, not appended to** (changed while building, 22 Dec 2026). That way a repo that is later made private or deleted, or a person who hides their profile, drops out of the feed the next morning with nothing to scrub. Event ids are a hash of person, kind and subject, so they stay stable from one run to the next.
- **Fetch change:** add `mergedAt`, `url` and `repository.isPrivate` to the PR search query, and `isPrivate` to repos. The fetch runs on Adarsh's own GitHub token, which can see his private repos. The feed only shows repos marked `isPrivate: false`, so data fetched before this change produces no repo or PR events until the next daily fetch. Without them the feed would date PRs by when they were opened, not when they were merged.
- **Guards:** add `activity.json` to the existing PII check. Titles come from public PR and repo text, so cut them to 80 characters and strip emails and phone numbers. Drop any event whose repo is private (none should show up, but check anyway).

## UI notes (follow DESIGN.md)

- Rows: 28px avatar, then a name in ink, then the action in secondary ink with the subject in **semibold**, then a mono date chip on the right. Rows are separated by hairlines, with no grey fills.
- Colour: use the platform colours for the icon tint (GitHub green for PRs and repos, LeetCode difficulty colours for LC). Keep blue for "you": if you're signed in, your own events get the blue "you" mark.
- No auto-scrolling list like Superteam's. It fights reduced-motion settings and screen readers. Use a static list, and at most a one-time stagger on first paint (`choreograph`), which is turned off under `prefers-reduced-motion`.
- Empty day: "Quiet day. Last activity was Tuesday." Never leave the card blank.

## Share links (phase 3)

- **Every event has its own page** at `/u/<person>/e/<event>/`, with a share image that says what they did (the subject heavier), the project description or PR title under it, and where and when. The page leads with the person, then the sentence, the links to the work and a Share button.
- **Links keep working for a year.** `activity.json` carries an `archive` of events that aged out of the 30-day window, for up to 365 days. Each run re-checks them: an archived event is dropped once the person is no longer listed, or once today's data can't confirm its repo is public (a repo made private looks exactly like a missing one to the fetch, so it can't be told apart and is dropped).
- **Share in rows** is a quiet icon at the right of each row on `/activity` and on profiles. It opens the phone's share sheet, or copies the link and says so. The home card has no room for it.
- **RSS** at `/activity.xml` lists the 30-day feed, each item linking to the event's page.

## Opting out

**No switch** (decided while building phase 2, 22 Dec 2026). Adarsh removed the "Show me on the board" switch on 18 Dec 2026: "opt-out stays with Adarsh, by hand". A feed-only switch would bring back what was removed, so it wasn't built. The site doesn't mention opting out anywhere either (Adarsh, 24 Dec 2026): it is a college board, and people can talk to Adarsh in person. When Adarsh adds someone to the suppress list, it takes them off the board, and so off the feed, the next morning, because the feed only shows listed people.

## Phasing

| Phase | Scope | Effort |
|---|---|---|
| **1** (built 22 Dec 2026, branch `activity-feed`) | `mergedAt` fetch, `activity.json` with events 1–3 and 6, rail card, `/activity` page, PII guard, tests | ~1 day |
| **2** (built 22 Dec 2026, branch `activity-p2`) | state snapshots, events 4, 5 and 7, profile strip (no settings switch: see Opting out) | ~1 day |
| **3** (built 22 Dec 2026, branch `activity-p3`) | share page and share image per event (`/u/<id>/e/<event>/`), kept a year through an archive behind the 30-day feed; Share on `/activity` and profile rows; RSS at `/activity.xml` | ~1 day |
| **Later** | weekly digest page and share image; weekly WhatsApp post drafted by the butler for Adarsh to approve | ~1 day |

## Success measures

- At least 25% of home visits open a profile or link from the feed (needs privacy-safe page analytics; we have none today, so this is open).
- The weekly digest gets shared in both the Takshila and GDG TIU groups every week.
- No complaints about the feed showing something someone didn't want shown. Track this through the opt-out count.

## Decisions (22 Dec 2026)

1. **PR titles and repo names: show them, with limits.** A merged PR on a public repo is already public, and the maintainer accepted it. The title is what makes a row worth reading ("Add live camera to Perception" beats "merged a PR"), and it's the proof-of-work point of the site. Limits: public repos only; the title is cut to 70 characters, and emails, phones, URLs and tokens are stripped. If the title is empty, all "fix"/"update"/"wip" or shorter than 3 words, show "merged a PR into **owner/repo**" instead. A claimed person can hide any single event (phase 2). Adarsh was unsure and asked for a suggestion; this is the suggestion, and it can be reversed with a single flag (`FEED_PR_TITLES`).
2. **No rank climbs.** Ranks are relative, so one person's "+12 places" means twelve people went down a place. Rank changes also happen when new people are added to the board, not only when someone does more work. Levels are fixed score bands (BQ 6–8 = Builder), so a level up says something about that one person without saying anything about anyone else. Level ups carry the "moving up" story. Rank movement stays where it already is, on the board and the profile.
3. **Weekly digest: later.** It's out of phases 1–2.
