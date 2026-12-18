# 0007: Projects and live links age (scoring v0.4)
- Status: accepted, 18 Dec 2026
- Date: 18 Dec 2026

## Context
Four of the seven GitHub parts never looked at dates: Projects (28), Breadth (6), Shipping (6) and Tenure (4). A person with a good portfolio from two years ago and almost no public work this year could sit in the top 20, above people building every week. The board answers "who is building at TIU now", so old work should still count, but less.

## Decision
- Each counted project is worth 4 points if the person made a commit to it in the last 12 months, 2 points if in the last 24 months, and 1 point if older. The cap stays at 28.
- Live links (Shipping) age the same way: 2, 1 or 0.5 points each, cap 6.
- The date is the person's **own** last commit on the default branch (`history(author:{id}, first:1)`), not the repo's last push, so a teammate's push, a bot or a README tweak by someone else doesn't refresh it. If that date is missing we fall back to the last push.
- Breadth and Tenure are unchanged. Breadth is small and already needs real code in counted projects; Tenure is 4 points.

## Consequences
- Dormant portfolios drop. In the 18 Dec data, 56 of 301 ranked people lose points and nobody gains.
- New and first-year builders compete on equal terms with older accounts: what they built this year counts as much as anyone's.
- People who now work mostly in private repos also lose project points; their private-only weeks still count 25% in Consistency, and claimed profiles (ADR 0006) are the path to more.
- One extra field per repo in the existing user query; no new requests.
