# 0010: The board ranks people building now
- Status: accepted (Adarsh, 23 Dec 2026)

## Context
On 22 Dec, 572 people were ranked on GitHub. Half had nothing new in 12 weeks, 112 nothing in a year, and 3 had claimed their profile. A student who built something this month read "#340 of 572" and left.

## Decision
- A rank needs activity: any contribution GitHub shows in the last 12 weeks (or a verified private week), or a LeetCode solution in the last 90 days. That leaves about 285 on GitHub. Everyone else is "resting": profile and score kept, no rank, shown under the "Everyone" switch.
- Past ranks are counted again among the people ranked today, so the change (and anyone leaving later) moves nobody up or down.
- Claimed profiles get a blue tick everywhere their name is listed.
- "Climbers" lists the biggest moves over 30 days (7 until there is a month of history).

- The 7 days / 30 days / 1 year switch is gone. It only changed what the ▲/▼ arrows compared with, and read as a weekly or yearly board. Arrows are always 7 days.

## Considered
- **Claimed people only, by default:** 3 people today. Add a "Claimed" option to the switch at about 50 claims.
- **Weekly board by default:** most of the score can't move in a week, so it would rank raw volume, against ADR 0006, and empty out during exams.
- **Counting only public, filtered commits as active:** drops 44 more people, several of them strong, who seem to work mostly in private repos. A trivial commit can keep a rank, but it can't raise one.
