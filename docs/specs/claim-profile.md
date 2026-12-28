# Spec: Claim your profile

- Status: built 18 Dec 2026 (phases 1–3), switched off until the GitHub OAuth app (and, for phase 3, the GitHub App) exist. Phase 3 is ADR 0008.
- Builds: ADR 0006 §3 Tier 1, plus verified LeetCode links. Tier 2 (verified private work) stays out of scope.
- Designs: Doop canvas `5fjtHjpabR`, page "F · Claim your profile" (https://doop.design/c/5fjtHjpabR?page=SG--9HOrbF). Frames 1–7, plus a dark-theme check (2b). The designs use the live site's tokens (`--color-l-*` on the canvas = `DESIGN.md`).

> **Changed 23 Dec 2026 (ADR 0012).** The header says "Connect GitHub" and goes straight to GitHub. `/claim/join` is now "Found you" (claim with one tick) or "Join the board" (listed with the next hourly publish, no check first), and both end on `/welcome`: the board's river with one podium on it, where their photo lands, takes its tick, and their builder number is cut into the brick, with confetti. Where the text below says "ask to be added" or `/me?welcome=1`, this wins.

## 1. Why

Everyone is listed from public data. That works, but students can't fix what we got wrong (year, department), can't add a LeetCode link we can trust, and can't leave without messaging someone. Claiming gives each student control over their own profile, and keeps every score rule the same for everyone.

**Non-goals:**
- Claiming never changes a score.
- No passwords, no email sign-up, no social features, no notifications.
- No `repo` scope and no Contents access, ever (ADR 0006).

## 2. User flow

```
Profile (unclaimed)              [1A]
  └─ "Claim profile" ─► /claim/<id>   consent           [2, 6]
        └─ "Continue with GitHub" (18+ ticked) ─► github.com/login/oauth/authorize (no scopes)
              └─ /api/auth/callback
                    ├─ match            ─► /me?welcome=1   settings   [4, 7]
                    ├─ other account    ─► /claim/result?r=mismatch   [3B]
                    ├─ not listed       ─► /claim/join                [3C]
                    └─ cancelled/expired─► /claim/result?r=cancelled  [3D]
Profile (claimed, visitor)       [1B]
Profile (claimed, owner)         [1C] ─ "Edit profile" ─► /me
/me ─ Link LeetCode ─► dialog [5A] ─ Unclaim ─► hold-to-confirm dialog [5B]
```

## 3. Screens and their rules

| # | Screen | What it must do | Key decisions |
|---|---|---|---|
| 1A | Profile, unclaimed | Shows "Claim profile" (outline, person-tick icon) next to Share. | Replaces today's "This is me". Year and department stay hidden until the owner sets them. |
| 1B | Profile, claimed (visitor) | Blue tick after the name; year and department in the subline. | Same tick on board rows and in search (Adarsh, 23 Dec 2026; before, an ink "Claimed" label on the profile only). |
| 1C | Profile, claimed (owner) | "Edit profile" + Share; header shows the owner's avatar; their rows get the blue "You" highlight on every device. | The owner view comes from `/api/me`. The page itself stays static. |
| 2 / 6 | Consent `/claim/<id>` | Who is being claimed (avatar, handle, rank), what claiming unlocks, exactly what GitHub shares, an 18+ checkbox, one ink "Continue with GitHub" button. | After Vercel's single-column sign-in and GitHub's own permission list. If the box isn't ticked, the browser asks for it (`required`); the button is never greyed out. |
| 3A | Checking | Spinner, "Checking it's you". | Usually shown for under 2 s. |
| 3B | Wrong account | Says which account signed in; offers "Claim your own profile" and "Use another GitHub account". | Nothing is stored. |
| 3C | Not on the board | Graduating year, department and "I study at Techno India University", then "Ask to be added". | Goes to Adarsh's private review list; one pending request per GitHub account. |
| 3D | Cancelled or expired | "Nothing was shared", Try again / Back to profile. | Also covers a bad `state`, a reused code and GitHub errors. |
| 4 / 7 | Settings `/me` | Cards: About you (graduating year, department), Links (LeetCode verified, LinkedIn, website from GitHub), Private work (status only), Unclaim and delete. (A "Show me on the board" switch was built, then removed at Adarsh's request on 18 Dec 2026: opt-out stays with him, by hand.) | Vercel-style cards with Save in the footer bar; the danger card is last. On phones, the side nav becomes a row of pills. |
| 5A | Link LeetCode | Username, a one-time code (`tiu-XXXX-XXXX`) to paste into the LeetCode summary, then "Check my summary". | The code expires in 30 min. On success the link shows as "Verified". |
| 5B | Unclaim | Explains what is deleted and what stays; "Hold to unclaim" (about 1.2 s). | Hold-to-confirm, so a stray tap can't do it. |

### Copy rules
- Plain English, sentence case, no mono except numbers and codes.
- Never mention how candidates are found (private lists).
- Never promise what we can't back. "The sign-in is thrown away right after" is true because we revoke the token (§5).

### States to build and test for every screen
- Default, hover, focus (2px blue ring), pressed, disabled-by-browser, loading, error, empty.
- Light and dark (2b shows dark works with the same tokens).
- 390 px phone and 1440 px desktop.

## 4. Architecture

The site stays a static export on Cloudflare Pages. Claiming adds **Pages Functions** under `/api/*` on the same origin (buildersof.tech), plus one **D1** database. There are no new servers.

```
browser ──► buildersof.tech (static HTML, unchanged)
   └─ fetch /api/me, /api/auth/*  ──► Pages Functions ──► D1 (claims)
                                         └─► GitHub OAuth + REST /user, LeetCode GraphQL (aboutMe)
VPS hourly job ── wrangler d1 export (claims) ──► pipeline build ──► dist ──► Pages deploy
```

### GitHub sign-in
- An **OAuth App** owned by Adarsh's account, requesting **no scopes**. That gives read-only access to public information only.
- Flow:
  1. `state` plus PKCE S256, kept in a 10-minute HttpOnly cookie.
  2. Exchange the code for a token.
  3. Call `GET /user` to read `id`, `node_id` and `login`.
  4. **Delete the grant at once** with `DELETE /applications/{client_id}/grant`, so the app also disappears from the student's authorized apps.
- We never store tokens or codes.
- If LeetCode blocks the site's check, the code is queued and the hourly job on the VPS checks it within the hour.
- **Matching:** compare GitHub's `node_id` with the person's GitHub node `id`, which the pipeline already fetches. Add it to the snapshot as `ghId`. This keeps working after a username change.

### Session
- A cookie `s` = HMAC-SHA256 over `{githubId, personId, v, exp}`.
  - Flags: HttpOnly, Secure, SameSite=Lax, Path=/; 30 days.
  - `v` is a per-claim counter: unclaiming bumps it, which kills every session.
- Writes need the cookie plus an `Origin` header equal to buildersof.tech (CSRF).

### Data (D1)

| Table | Columns | Notes |
|---|---|---|
| `claims` | `github_id` PK, `person_id`, `login`, `claimed_at`, `consent_version`, `adult_confirmed_at`, `class_of`, `dept`, `linkedin`, `leetcode`, `leetcode_verified_at`, `hidden` (unused since the switch was removed), `v`, `updated_at` | The only table holding a person's settings. |
| `lc_challenges` | `github_id` PK, `handle`, `code`, `expires_at` | Deleted on success or expiry. |
| `join_requests` | `github_id` PK, `login`, `class_of`, `dept`, `created_at`, `status` | Reviewed by hand. |
| `rate` | `key`, `window`, `count` | Simple per-IP and per-account limits (e.g. 10 sign-ins and 20 writes an hour). |

`person_id` is the page they had when they claimed, and stays: their pictures are stored under it. Where their page is now comes from `github_id` (`pageOf` in `web/server/core.ts`), because it moves when they change their GitHub username.

- **Stored:** the verified primary email, for Adarsh only (ADR 0013; claims before 24 Dec 2026 have none). No name from GitHub, no IP addresses.
- **Unclaim deletes** the `claims` row, any challenge and any join request.

### API (Pages Functions, zod-validated)

| Route | Does |
|---|---|
| `GET /api/auth/start?u=<personId>` | Sets state/PKCE, redirects to GitHub. |
| `GET /api/auth/callback` | Match, mismatch, not listed or cancelled (3A–3D); creates the claim on a match. |
| `GET /api/me` | Owner's settings and claim status, or 401. Cached `private, no-store`. |
| `PATCH /api/me` | `class_of` (current year −1 to +5), `dept` (fixed list), `linkedin` (must be `linkedin.com/in/<slug>`). |
| `POST /api/me/leetcode/challenge`, `POST /api/me/leetcode/verify` | Issues a code; checks `matchedUser.profile.aboutMe` contains it. |
| `POST /api/me/unclaim` | Deletes everything and clears the cookie. |
| `POST /api/join` | Join request (3C). |
| `POST /api/auth/signout` | Clears the cookie. |

### Pipeline and publishing
- A new **hourly** user timer, `tiu-leaderboard-claims`, runs:
  1. `wrangler d1 export` into `data/private/claims.json` (never committed).
  2. If anything changed since the last run: build, then dist, then the desktop e2e tests, then deploy.
  3. The daily 05:00 job does the same merge.
- `build.ts` applies claims:
  - `class_of` and `dept` override what we inferred.
  - A verified LeetCode becomes a high-confidence link.
  - `linkedin` replaces any found link.
  - The person gets `claimed: true` (the source of the 1B label).
- Join requests land in `data/private/review.md` for Adarsh. An approved one becomes a confirmed candidate.
- `SCORING.md` gets one sentence: claiming never changes a score.

## 5. Privacy, safety, compliance
- **Purpose:** proving ownership and letting the owner edit their own profile. The consent text is versioned (`consent_version`).
- **18+ only:** self-declared and time-stamped. India's DPDP Act requires verifiable parental consent for anyone under 18, so under-18s can't claim. Opt-out by hand still covers them.
- **GitHub's Acceptable Use Policies:** we use only data the student authorised, for that purpose.
- **Threat model additions** (to `docs/THREAT-MODEL.md`):
  - Someone claiming another person's profile: blocked by the node-id match.
  - Borrowing a stranger's LeetCode: blocked by the summary code.
  - CSRF: SameSite plus the Origin check.
  - Session theft: HttpOnly, and unclaim kills all sessions through `v`.
  - Join-request spam: rate limits and one request per account.
  - Account takeover through a renamed GitHub login: we match on `node_id`.

## 6. Build plan

| Phase | Scope | Done when |
|---|---|---|
| 1 | OAuth claim, `/api/me`, 1A–1C, 2, 3A/3B/3D, settings "About you", unclaim, session "you" | e2e passes with GitHub mocked (route intercept) for every result state; axe clean; tested on a real phone |
| 2 | LeetCode verification (5A), LinkedIn edit, join requests (3C) | A verified LeetCode appears on the profile after the hourly job |
| 3 | Tier 2 GitHub App (Metadata read) for private weeks at 75% (built on Adarsh's request, 18 Dec 2026) | ADR 0008; e2e covers install on own account, refusal of another account, removal |

**Each phase:**
- Unit tests: matching, validation, cookie signing, `state` and PKCE.
- Playwright: all states at 390 and 1440, light and dark.
- The `design-review` workflow on the built pages.
- Changelog entries.

## 7. Needs Adarsh before building
1. **Create the GitHub OAuth App** (github.com → Settings → Developer settings), with callback `https://buildersof.tech/api/auth/callback`. Only Adarsh can do this. The secret goes into Pages secrets via `wrangler pages secret put`.
2. **Approve the Cloudflare changes:** one D1 database, Pages Functions on `builders-of-tiu`, two secrets (`GITHUB_CLIENT_SECRET`, `SESSION_KEY`). All on the free tier.
3. **Decide:**
   - ~~Self-serve "Show me on the board" toggle~~: built, then removed by Adarsh (18 Dec 2026). Opt-out stays by hand.
   - Should **"Claim profile" replace "This is me"**? Recommended: yes. Claiming gives the "you" highlight on every device.
   - Keep claiming **18+ only**? Recommended: yes, for DPDP.
   - Is **within an hour** right for edits to show (hourly job), or is daily enough?
