# 0019. Cheers, notes and comments on projects

Date: 28 Dec 2026. Status: accepted.

## Context
Project pages could be read and nothing else. Adarsh asked for something to do on them, like Product Hunt, "without a rat race".

## Decision
- **One heart per person per project**, with its number for everyone to see. Taking it back is as easy. Whoever wrote part of a project can't cheer it.
- **Why, in one press:** after a cheer, four ready notes (Useful, Great design, Clever idea, I'd like to help build this), one each. The side column shows how many said what, and who.
- **Comments are open**: anyone connected can write, up to 300 letters, shown at once. Answers go one level deep. The writer can delete theirs and the maker any on their project. An answered comment leaves an empty place, so the answers still make sense.
- **Nobody reads them first.** Anyone connected can report one. Adarsh gets a WhatsApp with what is new, and with what was reported (`pipeline/src/talk-news.ts`, every 5 minutes).
- **Kept in D1** (`cheers`, `comments`, `reports`), never in the release. A page is drawn with what was said and redrawn when that changes: a project by `talk:<repo>`, the gallery by `cheers`. So visitors and search engines get it in the HTML, and only signed-in people ask the API, for what they did themselves.
- **One set of rules** (`pipeline/src/talk-schema.ts`, zod) for the comment box and the API. The box's code is loaded only for people who are signed in.
- **A name comes from the site, not the comment**: rows hold who wrote them by GitHub id, so a new name or photo shows everywhere, and someone who leaves or is taken off is gone from every page.

## Left out
- Telling makers about new comments: the site has no way to reach them yet.
- Project of the week and month, and the awards. A cheer keeps the time it was given, so they can count from the first one.
