# 0017. Some projects get a page of their own

Date: 27 Dec 2026. Status: a trial; more go in by the same rules since ADR 0018.

## Context
People search for a project by its name, and the site had nothing to answer with but its maker's profile. A page for every project would mean over a thousand, most of them saying one line: search engines count such pages against a site.

## Decision
- **A short list, picked by hand** (`web/src/lib/project-pages.ts`): 35 to start with. Each runs somewhere, says what it is in its description, and had its picture looked at by a person. Portfolios, copies of a known site, pages that are only a login or a loading screen, and pictures of something else were left out.
- **The rules still apply every day.** A page is gone when its repo is no longer on its maker's profile or loses its picture or description, and leaves search while its live link doesn't answer.
- **It lives under its maker**, `/u/<person>/p/<project>/`, and is one of their own pages (ADR 0015): drawn again only when something on their profile changes.
- **What it is, in the project's own words:** the pipeline keeps the first paragraphs of prose from the README (`readmeAbout`), and nothing when they hold a contact detail or there are none.
- **Contributors** are the people GitHub counts commits for on the main branch (`pipeline/src/contributors.ts`), read when a project is looked at, once a week. Bots and coding agents are left out, and so is anyone who was taken off the site.
- **`/projects` lists them**, so visitors and search engines can reach every one.

## After four to six weeks
Add more only if search engines list these and people open them. Otherwise stop, and fold them back into the profiles.
