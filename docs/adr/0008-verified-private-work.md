# 0008: Verified private work (claimed profiles, Tier 2)
- Status: accepted (built 18 Dec 2026, switched off until the GitHub App exists)
- Date: 18 Dec 2026
- Builds on: ADR 0006 §3 (claimed profiles), docs/specs/claim-profile.md phase 3

## Context
Private-only weeks count 25% because nobody can check them: GitHub shows only an anonymous count, and a cron job can fill a private repo as easily as a public one. Some students do most of their real work privately (internships, client work, coursework). Adarsh asked for all phases of the claim spec on 18 Dec 2026, including this one.

## Decision
- A claimed student can install the **Builders of TIU** GitHub App on private repos they choose. Its only permission is **Metadata: read**. That allows the repo list and `GET /repos/{o}/{r}/stats/contributors` (weekly commits, additions, deletions). It can't read code, issues or anything else.
- The site keeps the installation id only after checking with GitHub that the installation is on the student's **own user account** (node id match). Installs on organisations or other accounts are refused, so employer and team code stays out.
- The VPS job (`pipeline/src/private-work.ts`) reads, per week of the last 52, whether the student made at least one commit averaging **more than two changed lines per commit** in their own, non-fork private repos. That is the same "not trivial" bar as public commits. Repos over 10,000 commits report no line counts; their weeks count on commits alone.
- A verified private week counts **75%** in Consistency (public 100%, unverified private 25%). Nothing else changes.
- **Stored:** the week start dates and how many repos were read, in `data/private/private-work.json` (0600). No repo names, no line counts, no tokens. Removing the app, unclaiming or hiding drops it at the next run, and removing or unclaiming also uninstalls the app.

## Consequences
- **Good:** private builders get credit that matches what they let us check, with the same rules for everyone.
- **Bad:** someone could still automate commits in a private repo with real diffs; the 75% cap (not 100%) and the per-week counting limit how much that buys. Timing and message checks aren't possible with Metadata only.
- **Setup:** Adarsh creates the GitHub App (Metadata: read only; setup URL `https://tiu.boogles.dev/api/app/setup`, "redirect on update" on), and gives its id, slug and private key. Until then the option is hidden.
