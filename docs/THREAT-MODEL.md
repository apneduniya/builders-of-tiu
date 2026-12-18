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
| PII leaking into the snapshot | Snapshot built from an **allow-list** of fields (name as shown on GitHub/LeetCode, usernames, LinkedIn URL from their own profile, scores, levels). Tested with a check that fails the build on email, phone or DOB patterns | build |
| X / Instagram links | Not in the allow-list | build |
| Injected HTML from bios and READMEs | Render as text only; no `dangerouslySetInnerHTML`; links only to github.com, leetcode.com and linkedin.com | build |
| LeetCode block or ToS | Throttle (1 request per 2 s), cache 24 h, run GitHub-only if it fails, honour any block. LeetCode has no official API; this uses the public GraphQL the site itself uses | accepted risk |
| GitHub limits | GraphQL with cost-aware batching, conditional requests, cache | build |
| Secrets | GitHub token stays on the VPS; the static site has none | build |
| Opt-out not honoured | Suppress list applied at the snapshot stage, with a test | build |

## 3b. Delta for the web build (18 Dec 2026)
| Risk | Mitigation | Status |
|---|---|---|
| Visitors' IPs leak to GitHub/LeetCode through hotlinked images | Avatars mirrored at build (ADR 0005); CSP `img-src 'self' data:` | build |
| Repo descriptions, names and bios render as HTML | React text only; no `dangerouslySetInnerHTML`; outbound links built from usernames, never from free text | build |
| Third-party scripts | None. No analytics with personal tracking; fonts self-hosted via `next/font` | build |
| Clickjacking / sniffing | `_headers` on the host: CSP `frame-ancestors 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` | build |
| Rank history reveals who was suppressed | History files hold ids and ranks only; suppressed ids are deleted from every history file on the next run | build |
| Going public publishes students' names | Deploy only after Adarsh approves host and domain; private review first (PRD riskiest assumption) | open |

## 3c. Delta for confirmed seeds and portfolio links (18 Dec 2026)
- **Confirmed seeds:** a private seed entry can be marked confirmed. Seed files stay in `data/private/` (git-ignored); only handles and the flag feed the pipeline, and the PII guard still fails the build on any email or phone in the snapshot. A wrong handle on a confirmed entry would list a real person's public profile; the suppress list still wins.
- **New public field:** `website` comes from the person's own GitHub website field. It is forced to https and stripped of query strings, and it's dropped for social or link-hub hosts (X, Instagram, LinkedIn, Linktree and others), so the "no X/Instagram" rule holds. Links carry `rel="noopener noreferrer nofollow"`.

## 4. Review
Review before launch and after adding each new college. Open accepted risks: LeetCode's unofficial API; self-declared TIU claims.

## Data handled
- **PII:** names (as people show them publicly) and public profile links. Private seed lists are **never** read into the pipeline's public path; at most usernames are taken from them.
- **Third-party content:** GitHub data (GitHub's API terms allow it with attribution and rate limits); LeetCode public profile data (no official API; scraped politely).
