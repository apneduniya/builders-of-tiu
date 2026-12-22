# 0009: Real pictures on project cards
- Status: accepted
- Date: 22 Dec 2026

## Context
People open a profile to see what someone made and to try it. The cards had only a name, a description and score notes. Of 621 projects on profiles, about 130 have a live site and some more show a demo video or picture in their README.

## Decision
- `pipeline/src/projects.ts` runs after the snapshot and writes `data/public/projects.json` plus 800×500 WebP pictures in `web/public/projects/`. The picture is the live site's first screen, else the README's demo video thumbnail, else the README's first picture. Each project is looked at once a week.
- It is a separate file, not part of the snapshot: the site builds without it, and a failure never blocks the daily refresh.
- Pictures are mirrored, so visitors' browsers still contact no other site.
- A site that doesn't answer (404, 410, 5xx, no DNS) gets no Live button.
- The stack comes from the repo's manifests, topics and main language (`stack.ts`), never guessed from text.

## Safety
The live sites are untrusted pages opened in a browser on our server. All their traffic, WebSockets included, goes through a local proxy that opens only HTTPS to public addresses and dials the address it checked (`safe-browser.ts`). Downloads and service workers are off, and every site gets a fresh context. Private repos are never read into the output.
