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
- **19 tags, and one of their own.** "Other" takes a tag in the maker's words. It shows as a switch in the gallery with a plain label for an icon, and the WhatsApp says it is new. To take one up: add it to `PROJECT_KINDS` and draw its icon, or list it under `SAME` when it is one of ours by another name; projects that already use it follow by themselves.
- **Others go in on their own** (`pipeline/src/pick.ts`, asked for by Adarsh, 28 Dec 2026). Every repo on a profile that is live, described and has a picture of its own page is read once by a model, with that picture, against the rules of ADR 0017: no portfolio, copy, bare login, practice exercise or company page. It writes the one line and picks the tag. It is read again only when its address, its words or the rules change. The answer is one of a few fixed ones and the line is held to the form's own limits, so a README can't talk its way to anything but a place in the gallery. Tried on 145 projects: 67 fit, among them 30 of the 34 picked by hand that it could judge. The hand-picked list stays, and its lines win.
- **A new project leads the gallery for a week**, or nobody would see it under the starred ones.
- **The same rules on both sides:** one zod schema (`pipeline/src/project-schema.ts`) is what the form checks a field against when it is left (TanStack Form), what the API checks before it saves, and what reads the row again. The browser's check is a help; the API's is the one that counts. It is in a file of its own so other pages don't carry zod.

## Consequences
- The public description, README opening and page picture of students' projects are sent to the model provider. Nothing private is.
- When the model can't be reached, nothing new goes in and what is there stays.
- Leaving the site deletes their projects and pictures with the claim.
- Someone with a single commit can add a teammate's project first. Accepted while few do it: we hear of each one.
- A question for visitors is left out until there are comments to answer it in.
