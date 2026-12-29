# How ranks are worked out (v0.2, 18 Dec 2026)

This page is published on the site.

## Principles
- Real work counts. Raw counts don't. A thousand empty commits score less than one project other people use.
- Only public data. Private contributions show as a number on GitHub but can't be checked, so they count at a reduced weight.
- Every score on a profile is broken into the parts it counted, with the public profile it came from linked at the top.

Claiming your profile never changes your score. It lets you set your graduating year and department, link a LeetCode account you prove is yours, or add LinkedIn; everyone's points come from the same public rules.

## BQ (builder quotient)
Every score is first counted in **points out of 100**: the parts below, each capped. The number you see is your **BQ**, those points read on a 10-point scale, the way a 10-point grade reads: about 6 is real, steady work, 8 and above is great, and 9 and above is rare.

| Points | 10 | 25 | 50 | 75 | 100 |
|---|---|---|---|---|---|
| BQ | 4 | 6 | 8 | 9 | 10 |

Between those marks it rises in a straight line. Ranks use the exact points, so two people with the same BQ are still ordered.

## GitHub score (0–100 points)

Computed from the person's public GitHub. Each part is capped, so one strong signal can't carry the whole score.

| Part | What counts | Cap |
|---|---|---|
| Projects | Own, non-fork repos that pass the project filter (below), 4 points each if the person committed to it in the last 12 months, 2 if in the last 24, 1 if older | 28 |
| Outside contributions | Merged PRs into repos the person doesn't own (up to their 300 most recent), merged by someone else, each worth 1 + log10(that repo's stars), ×2. PRs the author merged themselves into a team or org repo count at 25%, adding at most 8 points | 24 |
| Consistency ("build weeks") | Of the last 52 weeks: a week with at least one counted public commit, or a PR, issue or review on someone else's public repo, counts fully; a week with only private or uncounted activity counts 25%, or 75% when its private commits are verified (filter 9). How much you commit in a week doesn't matter | 16 |
| Impact | Stars and forks on their own repos, log scale; stars from throwaway accounts don't count (filter 10) | 16 |
| Breadth | Distinct languages with real code across their projects | 6 |
| Shipping | Counted projects with a homepage or deploy link, 2 each, aged the same way as projects | 6 |
| Tenure | Account age, 1 point per 6 months | 4 |

### Filters (what doesn't count)
1. **Forks** count only if the person added 10+ commits of their own.
2. **Project filter:** a repo counts only if it has ≥ 5 commits by the owner, its last push came at least 24 hours after it was created on GitHub, and it holds ≥ 30 KB.
3. **Commit dumps:** a repo whose whole history landed within 24 hours doesn't count as a project (covered by filter 2).
4. **Template and tutorial clones:** repos named after common course templates (e.g. "todo-app", "portfolio", "apna-college", "namaste-react") need 20+ commits to count as a project.
5. **Accepted by someone else:** an outside PR counts fully only if someone other than the author merged it, into a repo whose owner account was at least 90 days old when the PR was opened. A PR the author merged themselves into a team or org repo they don't own (with an owner account at least 90 days old) counts at 25%, and all such PRs together add at most 8 of the 24 points: it is real work, but nobody else reviewed it, and anyone can create an org.
6. **Trivial outside PRs** (typo-only, README-only, or "add my name" repos such as is-a-dev/register or first-contributions) don't count. README-only is read from the files a PR changed, not its title: a PR that also changes anything else counts.
7. **Contribution spikes:** a day over 50× the person's median is flagged for review.
8. **Commits that don't make a build week.** Only commit metadata is read (dates, line counts, the message's first line, who committed it), never code. A public commit doesn't count when:
   - a bot committed it (GitHub Actions and other `[bot]` accounts, such as scheduled jobs);
   - it's in the profile README repo (`username/username`), which automations update daily;
   - it changes 2 lines or fewer;
   - its message is repeated by a scheduled job (the same first line in 20+ commits and over half the repo's sampled commits). GitHub's own "Add files via upload" and "Update file" messages are exempt;
   - it was committed before the repo was created on GitHub (imported or backdated history; that work still counts through Projects).

   A commit's week is the date written in it (its committer date) when GitHub got it within 14 days of that date, else the week GitHub got it (filter 11). The 100 most recent commits per repo are checked (15 busiest public repos). Older days in a repo count when at least half its checked commits pass.
9. **Private contributions** (shown only if the person turns on "Include private contributions" on GitHub) can't be checked, so a week with only private activity counts at 25%, in Consistency and nowhere else. A student who claimed their profile can let us verify private work: they install the Builders of TIU GitHub App (Metadata: read only, it can't read code) on their own private repos. A week with at least one commit there, averaging more than two changed lines per commit, then counts at 75%. Only weekly totals are kept; organisation repos are never counted this way.
10. **Stars from throwaway accounts:** in a sample of each repo's 100 most recent stars (top 5 repos), a star doesn't count if the account was under 90 days old when it starred and has no repos of its own. The share that passes is applied to the repo's star count.
11. **When a commit counts.** The dates in a commit are written by the computer that made it, so they can say anything, past or future. The time of a push is written down by GitHub. So:
   - a commit that reached GitHub within 14 days of the date written in it counts on that date, which leaves room for working offline;
   - a commit that arrived later, or is dated in the future, counts in the week it was pushed;
   - rewriting a branch later (a rebase, or a force push) changes nothing for work that was pushed at the time;
   - where GitHub's record doesn't go back far enough to tell, the written date stands.

   The same goes for the weeks on the contribution graph that count 25%, and for the three active weeks a rank needs. The work itself counts towards Projects either way. A profile says how many commits this touched ("5 commits counted when pushed, not when dated").

Excluded commits are shown on the person's profile as a plain count ("14 small or automated commits not counted"). Nobody is labelled; the rules are the same for everyone.

## LeetCode score (0–100 points)

| Part | What counts | Cap |
|---|---|---|
| Problems solved | Easy 1, Medium 3, Hard 6, log scale | 45 |
| Contest rating | Rating above 1,400, scaled; needs at least 3 contests | 40 |
| Contests | Contests attended, 0.5 points each | 10 |
| Recency | An accepted solution in the last 90 days (from the 20 most recent) | 5 |

### Filters
- A contest rating with fewer than 3 contests counts at half weight.
- Accounts whose solved count jumps by 200+ in a week are flagged for review, not auto-scored. *(This starts once a week of history exists.)*

## Boards and ranks
- GitHub and LeetCode are separate boards with separate ranks. There is no combined or overall rank (decided 17 Dec 2026).
- Ranks are for people building now. You hold a rank on GitHub if your profile shows contributions in at least 3 different weeks of the last 12 (the columns of your contribution graph; private ones count if you show them on GitHub, or let us verify them), and on LeetCode if you solved something in the last 90 days. One quick commit doesn't earn a rank, and a month of exams doesn't cost a regular builder theirs.
- Everyone else is **resting**: listed under "Everyone", with their profile and score but no rank. A GitHub rank comes with the first update after their third active week, a LeetCode one after their next solution.
- Everyone active is ranked the same way, whatever their year. There is no separate graduates list (22 Dec 2026).
- Ties: higher score part "Outside contributions" (GitHub) or "Contest rating" (LeetCode), then the older account.
- Movement (▲/▼) compares today's rank with the snapshot 7 days earlier (30 days in "Climbers"), counted among the people ranked on both days, so someone joining or leaving the board moves nobody.

## Levels
Newcomer: below BQ 4 · Getting started: BQ 4–6 · Builder: BQ 6–8 · Strong: BQ 8–9 · Top: BQ 9 and above

## Changelog
- v0.5.7 (30 Dec 2026): when GitHub doesn't say which days someone worked, the days we last knew count. Before, they were scored by the older rule of v0.2 until the next answer. A PR counts when its title only starts like "add my name", such as "Add named exports" (filter 6). The weights are unchanged.
- v0.5.6 (29 Dec 2026): a live link counts for Shipping, and shows on the profile, when it was typed on GitHub without `https://`. The weights are unchanged.
- v0.5.5 (29 Dec 2026): README-only PRs are found by the files they changed (filter 6). Before, only a title starting with "Update README" gave one away, so the rest counted in full. The weights are unchanged.
- v0.5.4 (27 Dec 2026): a commit counts in the week GitHub got it when that was more than 14 days after the date written in it (filter 11). Before, the written date was taken as it was, though anyone can set it. The weights are unchanged.
- v0.5.3 (27 Dec 2026): the project filter's wording now matches how it has always worked: 24 hours from creating the repo to the last push, not two calendar days. Scores are unchanged. Signed-in owners see why a project on their profile doesn't count yet.
- v0.5.2 (27 Dec 2026): all of a person's public repos count. Before, only the 100 most recently pushed ones were read, forks included, so people with more lost projects, stars and forks. Private repos and PRs are never read for these parts, whoever they belong to. The rules and weights are unchanged.
- v0.5.1 (23 Dec 2026): a GitHub rank needs contributions in 3 different weeks of the last 12, not just one. Movement compares both days among the same people. Scores are unchanged.
- v0.5 (23 Dec 2026): only people active in the last 12 weeks (90 days on LeetCode) hold a rank; everyone else is resting. Scores are unchanged.
- v0.4.1 (22 Dec 2026): graduates are ranked like everyone else; the Graduates tab is gone.
- v0.4 (18 Dec 2026): projects and live links age. A project counts fully while the person keeps committing to it; after 12 months without their own commits it counts half, after 24 a quarter. The date is the person's own last commit on the default branch, so a teammate's or a bot's push doesn't refresh it. Before, a portfolio from years ago scored the same as one built this year.
- v0.3 (18 Dec 2026): harder to game. Consistency becomes build weeks: a week counts when it has real public work, so daily automated commits, bot commits, profile-README updates, one- and two-line edits and backdated history no longer fill weeks, and private-only weeks count 25% regardless of volume (before, the whole part was discounted by the share of private contributions, which penalised people who build in public every week and also work privately). Outside PRs must be merged by someone else into an established repo; self-merged PRs into team repos count at 25%, up to 8 points. Stars from throwaway accounts don't count.
- v0.2 (18 Dec 2026): scores shown as BQ (builder quotient) on a 10-point scale; the points and parts underneath are unchanged. Student status is read only from the person's own words (account age no longer counts).
- v0.1.1 (18 Dec 2026): combined rank removed; graduates listed, not ranked; movement windows defined.
- v0.1 (17 Dec 2026): first draft. The weights are starting values, checked against a hand-reviewed sample before launch.
