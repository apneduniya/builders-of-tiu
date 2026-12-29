# 0002: How we link identities and prove someone is at TIU
- Status: accepted
- Date: 17 Dec 2026

## Context
We list everyone by default (Adarsh's decision, 17 Dec), so we can't rely on people proving their own identity. One wrong link (someone else's GitHub on your name) or wrong college damages trust in the whole board. It has to work by hand for a few hundred people now and automatically later.

## Decision
**Every link and every affiliation is a claim with evidence and a confidence score.** Only claims at or above "high" are published.

Evidence types, strongest first:
| Evidence | Confidence |
|---|---|
| Adarsh confirmed by hand (`data/private/manual.yaml`) | certain |
| Platform A links to platform B (LeetCode's githubUrl, GitHub's social accounts or blog, a README link to leetcode.com/u/…) | high |
| Both profiles link to the same LinkedIn or personal site | high |
| Same uncommon username on both, plus matching real name | medium |
| Same real name only | low (never published) |

Affiliation (is this person at TIU):
| Evidence | Confidence |
|---|---|
| Manual confirmation | certain |
| GitHub bio or company, or LeetCode school, names Techno India University or TIU, Kolkata | high |
| Public member of a TIU organisation on GitHub | high |
| Has commits in a TIU organisation's repo, and nothing else says TIU | a candidate, not listed: anyone can contribute to a public repo (30 Dec 2026) |
| On a private candidate list Adarsh has checked and marked confirmed | high |
| Joined by connecting that GitHub account and saying so (ADR 0012, 23 Dec 2026) | high; Adarsh's `reject_tiu` wins |
| Their profile said so when we fetched it before, and no longer does (29 Dec 2026) | as it was: people leave the board by hand, not by editing a bio |
| Only on a private candidate list, with no public signal | medium: not published |

Private candidate lists (git-ignored, in `data/private/`) only **suggest** usernames to check, unless Adarsh has checked an entry and marked it confirmed (`tiu: true` in the seed file). Nothing from a private list is ever published: the public row comes from the person's own GitHub and LeetCode.

The suppress list (`data/private/suppress.yaml`) is checked last and always wins. A name on it, or in `reject_tiu`, stands for the GitHub account: the build remembers whose it is (`removed-accounts.json`), so a new username changes nothing.

## Consequences
- Good: every public row can be explained, and mistakes are traceable to one claim.
- Bad: some real TIU students won't show until confirmed. That's acceptable.
- Follow-up: a "claim your profile" flow (code in GitHub bio) would turn medium into certain without Adarsh.
