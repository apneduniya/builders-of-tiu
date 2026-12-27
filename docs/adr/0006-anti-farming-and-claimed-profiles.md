# 0006: Scoring v0.3 (anti-farming) and claimed profiles
- Status: accepted (v0.3 rules implemented 18 Dec 2026; claimed profiles Tier 1 built 18 Dec 2026, switched off until the GitHub OAuth app exists)
- Date: 18 Dec 2026

## Context
The rules are public, so anyone can read them and game them. The easiest part to game is Consistency: a cron job or GitHub Action that commits every day fills every week. A scan of the board's public commits on 18 Dec found exactly this:
- daily automated commits to a profile README (`Daily contribution update`, `chore: daily README update`);
- bot-committed "goals cache" updates;
- one-repo runs of one- and two-line web-editor edits.

That's 13 of the 115 people with 10+ sampled public commits. Two of them sit in the top 50 largely on "active every week".

Private work is the second problem. The current rule discounts the whole Consistency part by private *volume*, so someone who builds in public every week but also commits a lot privately loses most of the part.

What other boards do (sources in the research notes):
- **committers.top** caps yearly volume; its FAQ admits it can't tell how a change was made.
- **GitRanks and Hacktoberfest** count only PRs that someone else accepted.
- **Gitcoin Passport** counts distinct commit days, not commits.
- **OpenRank** square-roots activity and lets value flow from other people.
- **Kaggle and Stack Overflow** weight votes by who gives them and cap them daily.
- **StarScout** (arXiv 2412.13459) detects fake stars from one-star accounts and lockstep starring.

Nobody publishes backdating or cron detection, so those checks below are our own and stay conservative.

## Decision (proposed)

### 1. Count work that someone or something had to accept, not raw activity
- **Consistency becomes "build weeks".** A week counts fully when it has at least one *meaningful public* contribution: a commit that passes the commit filter below, or a PR, review or issue on someone else's repo. A week with only private activity counts at 25%. Volume no longer matters, so private-heavy builders who show up publicly aren't penalised twice.
- **Commit filter.** A commit doesn't count toward build weeks when any of these hold:
  - it was committed by a bot (`committer` login ends in `[bot]`);
  - it's in the profile repo (`login/login`);
  - its author date is more than 7 days before its committer date (backdated);
  - it changes 2 lines or fewer;
  - its first line repeats in more than 60% of that repo's commits in the year.

  These are cheap GraphQL fields: `committer.user.login`, `authoredDate`, `committedDate`, `additions` and `deletions`.
- **Outside PRs** count only when `mergedBy` isn't the author, and the target repo's owner account is at least 90 days old with activity of its own. This closes PRs merged into an alt account's repo. Self-merged PRs into an established team or org repo count at 25%, adding at most 8 of the 24 points (decided 18 Dec 2026: real team work, but unreviewed).
- **Impact** counts stars and forks only from accounts at least 90 days old that own a repo or have contributions (StarScout-lite). Lockstep starring is flagged for review, not removed automatically.

### 2. Flags are explained, never shamed
Excluded items are listed on the person's profile in neutral words ("14 automated commits not counted"). Nobody is labelled a cheater. Borderline patterns go to Adarsh's private review list. A rule only removes points when it is mechanical and public.

### 3. Claimed profiles, in tiers
- **Tier 0, now, no login.** A student turns on GitHub's "Include private contributions on my profile". The pipeline already reads those anonymised counts. They can't be checked, so they stay at 25%.
- **Tier 1: Sign in with GitHub.** An OAuth App with the `read:user` scope only. A Cloudflare Worker exchanges the code, reads aggregate contribution numbers once, revokes the token and stores no token, code or repo names. It proves ownership, which unlocks:
  - a "claimed" mark;
  - self-serve opt-out and deletion;
  - self-declared year and department.

  It can't read commit details, so private weight stays 25%.
- **Tier 2: Verified private work.** This is optional, and only if students ask. It uses a GitHub App with **Metadata: read only**, which can't read code, installed by the student on the personal repos they choose. `GET /repos/{o}/{r}/stats/contributors` returns their weekly commits, additions and deletions per repo. That allows the volume checks: weekly lines changed, tiny-diff repetition and one-repo concentration. It doesn't allow the timing or message checks. A private week verified this way counts at 75%. Org repos need the org admin's approval, so employer code stays out by default.
- **Never** request the `repo` scope or Contents access. They grant read access to code (and `repo` grants write access too).

### 4. Data rules for claims
- **Consent:** one screen that states the single purpose and shows exactly what will be published.
- **Storage:** aggregates only.
- **Deletion:** one-click "unclaim and delete".
- **Age:** claiming is limited to students 18 and older.
- **Compliance:** India's DPDP Act duties apply from May 2027, so we build for them now. GitHub's Acceptable Use Policies allow this data to be used only for the purpose the user authorised.

## Consequences
- **Good:** farming Consistency needs real, reviewable changes every week, which is roughly what building is. Private builders get credit that grows with how much they let us verify.
- **Bad:** one to three extra GraphQL queries per person a day. Some real people lose weeks, for example someone whose only public work is a profile README. That's intended.
- **Rollout:** v0.3 public rules first, because they need no new infrastructure. Tier 1 needs a Worker and an OAuth App. Tier 2 only on demand.
- Every change ships with a changelog entry in `docs/SCORING.md` and a re-run that shows who moved and why.

## Addendum, 27 Dec 2026: written dates are checked against GitHub's push log (v0.5.4)
v0.3 took a commit's committer date as the day it was pushed. It isn't: `GIT_COMMITTER_DATE` sets it as freely as the author date, so one afternoon's work can be written across a year and fill every week.

- **What GitHub knows.** `GET /repos/{o}/{r}/activity` lists every push with GitHub's own time and the commit it left on top. It is public for public repos, one page for almost all of them.
- **The rule** (`pipeline/src/pushes.ts`): the written date stands if the person pushed, or a pull request was merged, within 14 days after it. Otherwise the commit counts on the day of the first push that contains it. The first half is what keeps an honest rebase or force push from moving old work.
- **Everywhere the date helped:** build weeks, the graph's weeks that count 25%, the three active weeks behind a rank, and a project's age (never later than the last push).
- **Cost:** one REST request per repo for almost everyone, kept in `data/cache/pushes/`; after a new push only what is new is read. Repos whose commits all came within 14 days before their last push aren't asked about. If GitHub doesn't answer, what was known is used.
- **Who moved** (27 Dec, all 607 people, same data with both rules): 16 people's points, 14 of them by less than half a point. The honest cost is someone who commits often and pushes every few months; 30 days instead of 14 hardly changes that.
- **Not covered:** weeks of private work verified through the GitHub App (75%) come from weekly totals, which go by the written dates too. A log that begins after the repo does can't tell what was there before it.
