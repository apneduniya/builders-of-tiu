# 0018. People add their own projects

Date: 27 Dec 2026. Status: accepted.

## Context
`/projects` showed only what we had picked (ADR 0017). Makers had no way in, and couldn't change the line, the picture or the link we had chosen for them.

## Decision
- **Any connected student adds a project they worked on**: their own public repo, or one GitHub lists them as a contributor of. It has to be live. The code has to be public on GitHub for now.
- **It shows at once.** Nobody approves it. Adarsh gets a WhatsApp for each new one and can take it down (`docs/OPERATIONS.md`).
- **Most of the form fills itself in** from GitHub and the README. Needed: a name, one line, a live link, what it is for. The rest is optional: pictures, about, a demo video, who they are looking for.
- **One repo, one entry, one person who can change it.** A repo we had picked can only be changed by its owner; what they say replaces ours.
- **What they say lives in D1** (`projects`), not in the release, and is laid over it when a page is drawn, like other settings. The pipeline reads the same rows, looks at the site, takes a picture when they sent none, and keeps checking the link. What it finds at that address wins: a site that closed or that Google warns about loses its button and its place in the gallery.
- **Pictures** are cut to 1600 by 1000 in the browser, which also drops what a phone writes into a photo, and are kept in the data bucket under `uploads/`. One that no project uses is deleted an hour later.
- **A new project leads the gallery for a week**, or nobody would see it under the starred ones.
- **The same rules on both sides:** `pipeline/src/submitted.ts` is the one place that says what is allowed.

## Consequences
- Leaving the site deletes their projects and pictures with the claim.
- Someone with a single commit can add a teammate's project first. Accepted while few do it: we hear of each one.
- A question for visitors is left out until there are comments to answer it in.
