# How ranks are worked out (v0.2, 18 Dec 2026)

This page is published on the site.

## Principles
- Real work counts. Raw counts don't. A thousand empty commits score less than one project other people use.
- Only public data. Private contributions show as a number on GitHub but can't be checked, so they count at a reduced weight.
- Every score on a profile is broken into the parts it counted, with the public profile it came from linked at the top.

## BQ (Builder Quotient)
Every score is first counted in **points out of 100**: the parts below, each capped. The number you see is your **BQ**, those points read on a 10-point scale, the way a 10-point grade reads: about 6 is real, steady work, 8 and above is great, and 9 and above is rare.

| Points | 10 | 25 | 50 | 75 | 100 |
|---|---|---|---|---|---|
| BQ | 4 | 6 | 8 | 9 | 10 |

Between those marks it rises in a straight line. Ranks use the exact points, so two people with the same BQ are still ordered.

## GitHub score (0–100 points)

Computed from the person's public GitHub. Each part is capped, so one strong signal can't carry the whole score.

| Part | What counts | Cap |
|---|---|---|
| Projects | Own, non-fork repos that pass the project filter (below), 4 points each | 28 |
| Outside contributions | Merged PRs into repos the person doesn't own (up to their 100 most recent), each worth 1 + log10(that repo's stars), ×2 | 24 |
| Consistency | Weeks in the last 52 with at least one public contribution | 16 |
| Impact | Stars and forks on their own repos, log scale | 16 |
| Breadth | Distinct languages with real code across their projects | 6 |
| Shipping | Counted projects with a homepage or deploy link (2 each) | 6 |
| Tenure | Account age, 1 point per 6 months | 4 |

### Filters (what doesn't count)
Filters marked *(v0.2)* are published now but not yet applied; they'll be switched on in the next version and logged below.

1. **Forks** count only if the person added 10+ commits of their own.
2. **Project filter:** a repo counts only if it has ≥ 5 commits by the owner, its first and last push are on different days, and it holds ≥ 30 KB.
3. **Commit dumps:** a repo whose whole history landed on one day doesn't count as a project (covered by filter 2). *(v0.2: per-hour commit timing.)*
4. **Template and tutorial clones:** repos named after common course templates (e.g. "todo-app", "portfolio", "apna-college", "namaste-react") need 20+ commits to count as a project.
5. **Self-merged PRs** into their own repos don't count as outside contributions.
6. **Trivial outside PRs** (typo-only, README-only, or "add my name" repos such as is-a-dev/register or first-contributions) don't count.
7. **Contribution spikes:** a day over 50× the person's median is flagged for review. *(v0.2: capped at the median.)*
8. **Bot and automated commits** (GitHub Actions, dependabot, scripted daily-commit repos) are removed. *(v0.2)*
9. **Private contributions** count at 25% in Consistency and nowhere else.
10. **Stars from accounts under 30 days old**, or star bursts on one day, are ignored. *(v0.2)*

## LeetCode score (0–100 points)

| Part | What counts | Cap |
|---|---|---|
| Problems solved | Easy 1, Medium 3, Hard 6, log scale | 45 |
| Contest rating | Rating above 1,400, scaled; needs at least 3 contests | 40 |
| Contests | Contests attended, 0.5 points each | 10 |
| Recency | An accepted solution in the last 90 days (from the 20 most recent) | 5 |

### Filters
- A contest rating with fewer than 3 contests counts at half weight.
- Accounts whose solved count jumps by 200+ in a week are flagged for review, not auto-scored. *(v0.2: needs a week of history.)*

## Boards and ranks
- GitHub and LeetCode are separate boards with separate ranks. There is no combined or overall rank (decided 17 Dec 2026).
- Only current students are ranked. Graduates are listed on their own tab with their scores, but get no rank and don't take a place from a student.
- People whose year we can't tell are ranked as students until shown otherwise.
- Ties: higher score part "Outside contributions" (GitHub) or "Contest rating" (LeetCode), then the older account.
- Movement (▲/▼) compares today's rank with the rank on the snapshot 7 days, 30 days or a year earlier.

## Levels
Newcomer: below BQ 4 · Getting started: BQ 4–6 · Builder: BQ 6–8 · Strong: BQ 8–9 · Top: BQ 9 and above

## Changelog
- v0.2 (18 Dec 2026): scores shown as BQ (Builder Quotient) on a 10-point scale; the points and parts underneath are unchanged. Student status is read only from the person's own words (account age no longer counts).
- v0.1.1 (18 Dec 2026): combined rank removed; graduates listed, not ranked; movement windows defined.
- v0.1 (17 Dec 2026): first draft. The weights are starting values; they'll be checked against the HackDay TIU sample before launch.
