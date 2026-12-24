# 0014. Owners pick the projects on their profile

Date: 25 Dec 2026. Status: accepted (asked for by a student, passed on by Adarsh).

## Context
A profile shows three projects, chosen by stars. For someone with 158 repos that brought up their oldest ones, and the work they wanted to show was nowhere.

## Decision
- **Settings has a picker**, like GitHub's pins: up to six of their own public repos, shown in the order ticked. None ticked means the site chooses, as before.
- **Only what is shown changes.** Scoring never reads the picks.
- **Own, public, not a fork.** The API checks the shape of the list; the pipeline checks the repos themselves, and leaves out one that is gone, private or a fork.
- **Repos beyond the 100 we fetch** for everyone are fetched by name for their owner, for the card only.
- **The list in the picker** comes from GitHub when it opens, asked for as the app. We keep no token of theirs.
- **An email address or phone number** in a repo's description is left out, because the snapshot's privacy guard would otherwise stop the build for everyone.
- Picks go live with the hourly publish. Migrations now run before the claims are read, because a new column is asked for there.

## Considered
- **Copying their GitHub pins:** nothing to set up, but it would change every profile, including those whose owners never asked.
