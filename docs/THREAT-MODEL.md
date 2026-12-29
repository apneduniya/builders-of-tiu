# Threat model: TIU Leaderboard (17 Dec 2026)

## 1. What we're building
```
[GitHub API]  [LeetCode GraphQL]  [private seed lists]              
        \           |                 /
         v          v                v
   VPS pipeline (Bun) ── private cache + evidence (data/private, 0700, git-ignored)
         |
         v  allow-listed fields only
   data/public/snapshot.json ──> Next.js static build ──> Cloudflare Pages (public)
```
Trust boundaries: (a) external APIs → pipeline, (b) private store → public snapshot, (c) public site → visitors.

## 2. What can go wrong (STRIDE)
| Boundary | Spoofing | Tampering | Repudiation | Info disclosure | DoS | Elevation |
|---|---|---|---|---|---|---|
| APIs → pipeline | Someone puts "Techno India University" in their bio to get listed | Gamed stats (commit dumps, star rings, fake LeetCode solves) | — | — | LeetCode blocks us; GitHub rate limits | Malicious README content injected into the site |
| private → public | Wrong person linked to a GitHub | — | Can't explain why someone was ranked | Private seed data or evidence leaking into the snapshot | — | — |
| site → visitors | Fake "official" copies | — | — | Personal data scraped from the site | Traffic spikes (static: fine) | — |

## 3. Mitigations
| Risk | Mitigation | Status |
|---|---|---|
| Fake TIU claim | Fine to list (it's their public claim). Disputes are handled by hand and go on the suppress list | accepted |
| Wrong identity link | Publish high confidence and above only (ADR 0002) | build |
| Gamed stats | Published filters in SCORING.md; flag anomalies for review | build |
| PII leaking into the snapshot | Snapshot built from an **allow-list** of fields (name as shown on GitHub/LeetCode, usernames, LinkedIn URL from their own profile, scores, levels). What looks private in someone's name, links or repos is left out, and with a username that does, the person is, so one profile can't stop everyone's update. A last check still fails the build on email, phone or DOB patterns | build |
| X / Instagram links | Not in the allow-list | build |
| Injected HTML from bios and READMEs | Render as text only; no `dangerouslySetInnerHTML`; links only to github.com, leetcode.com and linkedin.com | build |
| LeetCode block or ToS | Throttle (1 request per 2 s), cache 24 h, run GitHub-only if it fails, honour any block. LeetCode has no official API; this uses the public GraphQL the site itself uses | accepted risk |
| GitHub limits | GraphQL with cost-aware batching, conditional requests, cache | build |
| Secrets | GitHub token stays on the VPS; the static site has none | build |
| Opt-out not honoured | Suppress list applied at the snapshot stage, with a test | build |
| A removed person's page still opens | Cloudflare Pages keeps deleted files for up to a week per city, and purging doesn't clear them. Their old page and photo addresses redirect to the board (`pipeline/src/removed.ts`); the list stays in `data/private/` | build |

## 3b. Delta for the web build (18 Dec 2026)
| Risk | Mitigation | Status |
|---|---|---|
| Visitors' IPs leak to GitHub/LeetCode through hotlinked images | Avatars mirrored at build (ADR 0005); CSP `img-src 'self' data:` | build |
| Repo descriptions, names and bios render as HTML | React text only; no `dangerouslySetInnerHTML`; outbound links built from usernames, never from free text | build |
| Third-party scripts | None loaded from other sites. Analytics is bundled and sent through our own address (3e); fonts self-hosted via `next/font` | build |
| Clickjacking / sniffing | `_headers` on the host: CSP `frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` | build |
| Rank history reveals who was suppressed | History files hold ids and ranks only; suppressed ids are deleted from every history file on the next run, and from the private daily state behind the feed (levels, solved counts, starred repos) | build |
| Going public publishes students' names | Deploy only after Adarsh approves host and domain; private review first (PRD riskiest assumption) | open |

## 3c. Delta for confirmed seeds and portfolio links (18 Dec 2026)
- **Confirmed seeds:** a private seed entry can be marked confirmed. Seed files stay in `data/private/` (git-ignored); only handles and the flag feed the pipeline, and the PII guard still fails the build on any email or phone in the snapshot. A wrong handle on a confirmed entry would list a real person's public profile; the suppress list still wins.
- **New public field:** `website` comes from the person's own GitHub website field. It is forced to https and stripped of query strings, and it's dropped for social or link-hub hosts (X, Instagram, LinkedIn, Linktree and others), so the "no X/Instagram" rule holds. Links carry `rel="noopener noreferrer nofollow"`.

## 3d. Delta for claimed profiles (18 Dec 2026, docs/specs/claim-profile.md)
New boundary: **visitors → claim API** (Pages Functions on the same origin, one D1 database).

| Risk | Mitigation | Status |
|---|---|---|
| Claiming someone else's profile | Matched on the GitHub account's node id from GitHub itself, never on a typed name; one claim per account and per profile (unique keys) | build |
| OAuth login CSRF / code injection | `state` in a signed 10-minute HttpOnly cookie scoped to `/api/auth`, plus PKCE (S256); a mismatch is treated as cancelled | build |
| Token theft or over-reach | Only `user:email` is requested, never code or private repos; the grant is deleted right after reading the account; no token or code is stored. The email is kept on the claim (3f) | build |
| Session theft | HMAC-signed HttpOnly, Secure, SameSite=Lax cookie; a per-claim version `v` means unclaiming signs out every device | build |
| CSRF on settings | Writes need the session cookie, a same-origin `Origin` header and a JSON body; unknown fields are rejected | build |
| Borrowing a stranger's LeetCode | A one-time code (30 min) must appear in that account's LeetCode summary; one verified owner per LeetCode account | build |
| Spoofed LinkedIn | Only `linkedin.com/in/<slug>` is accepted and normalised; it can't be verified, but only appears on the owner's own profile | accepted |
| Someone not at TIU lists themselves (ADR 0012) | They must be signed in to the GitHub account they list, so it is only ever their own public work; Adarsh is told who joined and `reject_tiu` or the suppress list removes them; a username already listed under another account is refused | accepted |
| Sign-in spam / brute force | Per-IP (hashed, salted daily, rows deleted after 2 h) hourly limits, loose enough for a campus behind one address, and per-account limits on joining | build |
| Under-18s | Self-declared 18+ checkbox, time-stamped with the consent version (DPDP Act); under-18s use opt-out by hand instead | accepted |
| Data kept after unclaim | Unclaim deletes the claim, any LeetCode code and any join request in one batch | build |
| Verified private work reading code or employer repos | GitHub App with Metadata: read only; installation kept only when it is on the student's own user account; only their own non-fork private repos are read; only week dates are stored; removing or unclaiming uninstalls or drops it (ADR 0008) | build |
| Picking a repo that isn't theirs, or a private one | Picks are names only, looked up under the owner's own account; private repos and forks are dropped when the snapshot is built (ADR 0014) | build |
| Claim data reaching the public repo | `claims.json` is exported to `data/private/` (0600, git-ignored); only the public fields it changes reach the snapshot, under the same allow-list and PII guard | build |

## 3e. Delta for visit counts and PostHog (23 Dec 2026)
Adarsh asked for visit records (whole site and per profile) and PostHog before launch. New boundary: **visitors → PostHog**, through `/api/p` on our own address.

| Risk | Mitigation | Status |
|---|---|---|
| Our own visit counts identify people | Our own table holds totals per page and day. "Already counted today" is a hash keyed with a secret that changes every day; those rows are deleted after the day. No IP, cookie or account is stored | build |
| PostHog builds profiles of students, some under 18 | Replaced by 3f (24 Dec 2026) | accepted |
| Visitors' addresses reach PostHog | The address and browser name are passed on, so PostHog can read the device. "Discard client IP data" is on in the PostHog project, so addresses aren't kept | build |
| Session cookies leaking to PostHog | The pass-through copies four named headers and never cookies or authorization (tested) | build |
| The pass-through used as an open proxy | POST from our own pages to the event endpoints only; 1 MB cap | build |
| Sign-in details in analytics | Query strings dropped except `utm_*`, `ref` and `r` (how a sign-in ended) | build |
| Inflated counts | Crawlers and link previews left out, owners don't count on their own profile, 3,000 views an hour per address. Counts are for us, not a ranking input | accepted |

## 3f. Delta for recorded visits and email (24 Dec 2026, ADR 0013)
| Risk | Mitigation | Status |
|---|---|---|
| People don't know they are recorded | A line in the footer of every page says use is recorded; the claim and join pages say visits carry the GitHub name before a claim is made | build |
| Recordings hold what someone typed | All inputs masked in the browser, and the one-time LeetCode code; typed text is never sent | build |
| An error message holds an address or a piece of an answer | Queries and email addresses are taken out in the browser before an error is sent (tested) | build |
| Under-18s among visitors | Only people who say they are 18+ can connect and be named. DPDP Act section 9 limits tracking of under-18s; reported to apply from May 2027 | open: decide before then |
| Emails leak | Only the verified primary address, only on the claim row; never in the API, the snapshot, `claims.json` or PostHog; deleted by unclaiming (tested) | build |
| People from other colleges on a board that says TIU | Accepted while they are few; `scripts/claimers.sh` shows each college | accepted |
| Older claims were promised no email | Not collected for them, even when they sign in again | build |
| Named visits outlive a claim | Unclaiming deletes the claim, not the visit history. Delete the person in PostHog by hand when asked | accepted |

## 3g. Delta for projects people add (27 Dec 2026, ADR 0018)
| Risk | Mitigation | Status |
|---|---|---|
| Adding someone else's project | GitHub is asked, as the app, whether the signed-in account owns the repo or has commits in it; one row a repo, and only who added it can write to it; one we picked, only its owner | build |
| A link to a harmful site | Google Safe Browsing before it is saved, about the link and about where it leads (Worker secret `SAFE_BROWSING_API_KEY`), and before every release by the pipeline; `https` only, no logins or ports in it; links carry `nofollow` | build |
| Rude or false text, shown at once | Text only, short limits, a WhatsApp for each new one, and a take-down that can't be undone by adding it again | accepted |
| An upload that isn't a picture | Its type and size are read from the file itself: WebP or JPEG only, 1600 by 1000 at most, reading stops at 1.5 MB; a name we make, sent with `nosniff` and a CSP that runs nothing; never SVG | build |
| Someone fills the bucket | Signed in only, 40 pictures an hour, unused ones deleted; 12 projects each | build |
| Where a photo was taken | The browser draws it again, which leaves out what the camera wrote. Someone who skips our page can only do that to their own picture | build |
| A README that tells the model what to answer (`pick.ts`) | The model has no tools and sees only that project; the answer is a fixed choice, a fixed tag and one short line checked for contacts, links and markup. The worst it wins is a place in the gallery, which we hear about | accepted |
| A rude tag of their own | Letters and numbers only, 20 at most, named in the WhatsApp; the take-down removes it | accepted |
| The link check used to reach inside | It runs on Cloudflare, which has no inside of ours to reach; the answer is only "opens" or not | accepted |

## 3h. Delta for cheers and comments (28 Dec 2026, ADR 0019)
| Risk | Mitigation | Status |
|---|---|---|
| Code or links in a comment | Shown as text by React, never as HTML; addresses aren't turned into links, so there is nothing for spam to win | build |
| Someone writes as someone else | The writer comes from the session; a request that names one is refused (unknown fields are) | build |
| Cheers from made-up accounts | One per connected account and project, 200 an hour; makers can't cheer their own. New accounts can still be made: watch before awards depend on it | open |
| Flooding | 20 comments an hour, 300 letters, and never the same words twice in a day | build |
| Abuse, shown at once | Report, delete by the maker, a WhatsApp to Adarsh with every new and reported one, and a take-down by hand | accepted |
| Someone's contact details | Email addresses, phone numbers and X or Instagram links are refused | build |
| Requests from other sites | Same-origin `Origin`, session cookie and JSON body, as for settings | build |
| Words that outlive their writer | Leaving deletes their cheers, comments and reports; someone who is taken off shows nowhere | build |
| Sign-in used to send people elsewhere | It comes back only to the gallery, the project form or a project's page, checked when it starts and signed until it ends | build |

## 4. Review
Review before launch and after adding each new college. Open accepted risks: LeetCode's unofficial API; self-declared TIU claims.

## Data handled
- **PII:** names (as people show them publicly) and public profile links. Private seed lists are **never** read into the pipeline's public path; at most usernames are taken from them.
- **Third-party content:** GitHub data (GitHub's API terms allow it with attribution and rate limits); LeetCode public profile data (no official API; scraped politely).
