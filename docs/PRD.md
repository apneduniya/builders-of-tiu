# TIU Leaderboard: PRD (v1.1, 18 Dec 2026)

Working name. The final name is an open decision (see the end).

## Why (problem, evidence)
- Nobody can see who the real builders and problem-solvers at Techno India University are. Clubs (Takshila, GDG TIU) recruit and judge on interviews and "felt like" impressions, and HackRIT (Sep 2026) showed how badly that goes.
- Existing tools don't cover it. Codolio and CodEyes are self-signup portfolios ranked mostly by LeetCode rating. checkgithub.fun, committers.top and GitRanks are GitHub-only, rank raw counts, and have no college view. The college leaderboards (CodeOvertake at NSUT, CodePVG and others) each serve one campus and look basic. Research: `../takshila/hack-day` chat, 17 Dec.
- Evidence it works: when we checked a set of TIU students' GitHub one by one (17 Dec), the result separated real builders (merged PRs into other people's repos, sustained projects) from new or empty accounts. Raw counts would have ranked them differently.

## Who
- **First users:** TIU students in Takshila, GDG TIU and the computing departments. About 206 public GitHub profiles already say "Techno India University".
- **Second:** club leads choosing members, organisers judging events, and recruiters looking at TIU.
- **Later:** other Kolkata colleges (TMSL, Heritage, IEM, JIS, Narula and more), then a college-vs-college view.

## Goals (v1, measurable)
1. A public TIU leaderboard listing at least 150 verified TIU students, each with a GitHub and/or LeetCode score, refreshed daily.
2. Every rank can be explained. Each profile shows the parts of its score, and a public methodology page lists every filter and weight.
3. Links shown are GitHub, LeetCode, LinkedIn and the person's own website (from their GitHub profile). X and Instagram are never shown.
4. The pipeline links identities across platforms (same username, links in profiles, LeetCode's GitHub/LinkedIn fields) and records the evidence for every link.

## Non-goals (v1)
- No sign-up, login or user accounts.
- No paid tier, ads or recruiter portal.
- No other coding sites (Codeforces, CodeChef, GFG). They come later if asked for.
- No other colleges until TIU is solid.
- No X or Instagram links, ever.

## Core flows
1. **Discover:** collect candidate usernames from every source: GitHub search ("Techno India University" in bio, company or location), GitHub org and repo contributors, LeetCode profiles with school = TIU, private seed lists (internal only).
2. **Link:** join one person's GitHub, LeetCode and LinkedIn, recording the evidence and a confidence for each link.
3. **Verify TIU:** mark a person as TIU only with public evidence (GitHub bio or company, LeetCode school, a LinkedIn link on their own profile), Adarsh's manual confirmation, including entries on a private list he has checked (ADR 0002). Unverified people stay out of the public list.
4. **Score:** compute the GitHub score and the LeetCode score with the published filters. Each platform is its own board; there is no combined rank (Adarsh, 17 Dec). Graduates are listed on their own tab but never ranked.
5. **Publish:** a static site built from a daily snapshot. It has the board with three tabs (GitHub, LeetCode, Graduates), filters by year, department and level, a time range for movement (7 days, 30 days, this year), a profile page per person, a "find yourself" search, a methodology page, and a Wrapped share card per person.
6. **Opt-out:** a person goes on a suppress list that the pipeline respects everywhere.

## Requirements
**Must**
- Profile photos: the person's GitHub avatar, else their LeetCode avatar, else a generated gradient. Mirrored at build time, never hotlinked (ADR 0005). LinkedIn photos are not used: LinkedIn has no API for them and its terms forbid scraping.
- Blue marks only the one thing that matters on a screen (active control, you, #1). Charts use the platform's own colours and greys (Adarsh, 18 Dec).
- Daily refresh with a cache that respects API limits (GitHub GraphQL 5,000 points per hour; LeetCode's GraphQL is unofficial, so throttle hard and back off).
- Anti-gaming filters (see `SCORING.md`), all published.
- Evidence stored for every identity link and affiliation, kept private.
- Suppress list respected everywhere: site, snapshot and caches.
- Light and dark, fast on phones, works with keyboard only.

**Should**
- Movement since last week (▲/▼).
- Year and department filters, where we know them.
- A share card (OG image) per profile.

**Later**
- Other Kolkata colleges and college-vs-college rankings.
- Claim your profile (prove it with a code in the GitHub bio), to add a LeetCode username or fix your year.
- Codeforces and CodeChef.

## Success metric
- 150+ verified TIU profiles at launch. Within a month, 30%+ of profiles visited from shared links (tracked through referrers, no personal tracking).
- No rank challenged that the published method can't explain.

## Risks and riskiest assumption
- **Riskiest assumption:** students see a public ranking as motivating, not hostile. **Cheapest test:** show the GitHub-only TIU list privately to 10 to 15 people from Takshila and GDG before launch and watch how they react.
- **LeetCode blocks or changes its unofficial API.** Mitigation: cache, throttle, and let the site run on GitHub alone if LeetCode fails.
- **Wrong identity links.** Mitigation: high-confidence links only, with the evidence stored. Anything ambiguous stays out until confirmed.
- **Private seed data.** Used only to find usernames to check against public data. It's never the public source for someone's name or college.

## Open decisions
- Product name and domain (a takshila.club subdomain or boogles.dev).
- Whether the site credits Takshila.
- Whether year and department come only from public data or also from private lists (that would be internal knowledge).
