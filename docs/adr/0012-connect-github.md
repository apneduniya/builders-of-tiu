# 0012: Connect GitHub, and joining without a check first
- Status: accepted
- Date: 23 Dec 2026

## Context
Only 3 of 575 listed students had claimed their profile. The header said "Manage profile", which means nothing to someone who has none, and a student we didn't list had to ask and wait days for Adarsh. Adarsh (23 Dec 2026): the header says "Connect GitHub"; whoever is on the list has claimed their profile, whoever isn't goes on it; and the moment should feel like an achievement.

## Decision
- **One door.** "Connect GitHub" goes straight to GitHub. On return, a signed 30-minute pass opens `/claim/join`: "Found you" for a listed student (one tick, 18+), "Join the board" for anyone else (year, department, "I study at TIU", 18+). Then `/welcome`.
- **Joining lists you.** This changes ADR 0002 for one case: a student's own word, given while signed in to the GitHub account being listed, counts as high confidence. `reject_tiu` in `manual.yaml` and the suppress list still win, every joiner is in `review.md`, and the hourly job tells Adarsh about every new claim, saying who joined and who was already listed.
- **It is tied to the claim.** Unclaiming removes the only evidence, so someone who joined this way leaves the board.
- **A builder number.** Claims are numbered in order and a number is kept for good. It is the reward: true, scarce, and equal for a newcomer and for #1. Claiming still never changes a score, level or rank, so the page never says it did.

## Consequences
- Good: from the header to the board in one minute, and years and departments get filled in.
- Bad: someone who isn't at TIU can list themselves until Adarsh removes them. They gain a row with their own public work, and no one else's data is touched. If it is abused, the switch is one line: stop treating `joined` as evidence in `pipeline/src/claims.ts`.
- Limits on sign-in are per address, and a campus shares one, so they are 300 an hour; joining is limited per GitHub account.
