# 0016. Pages draw first, everything else follows

Date: 25 Dec 2026, moved to the Worker (0015) on 27 Dec 2026. Status: accepted (Adarsh asked for a perfect score with nothing given up for it).

## Context
Lighthouse on a phone gave the board 57 to 73 and profiles 72. Three causes: a page waited for nine stylesheets and 145 KB of fonts before it drew anything, its scripts often ran before that first drawing, and PostHog froze the page just after it (0013).

## Decision
- **Each page carries its CSS.** After `next build`, `web/scripts/sheets.ts` makes a copy of the stylesheets without the rules nothing on the site uses. The Worker writes them into every page it answers with (`web/src/lib/first-paint.ts`), a few milliseconds of work. Their files are still named for React, switched off, so they aren't fetched again: `disabled` for the page itself, and `media="not all"` for Chrome, whose search ahead for files to fetch overlooks `disabled`.
- **What counts as used** is read from the code, because most pages are drawn long after the build: any word in it could be a class, and so could any name that starts the way the code starts one (`band-${level}`). Too much is kept rather than too little.
- **The first frame, then its fonts, then the scripts.** They are asked for only then. A hidden tab, an old browser and a slow phone each have a way on. A script the line loses is asked for again, six times in about a minute and whenever the browser is back online: React needs nearly all of them to start, and Next doesn't ask again for those a page starts with.
- **A press before React has started still counts.** Pages now show long before their buttons work on a slow phone, so the last button or switch pressed is pressed again once they do (`components/site/early-clicks.tsx`).
- **Small fonts first.** Headings and numbers come cut to the characters pages nearly always use, 32 KB for both; the whole fonts are fetched only for a letter those lack (`web/scripts/small-fonts.py`). General Sans may not be cut (its licence), so it is their own single file with every weight, 37 KB instead of 72 KB.
- **The small endless loops** (flames, crowns, the claimed tick) are only their first picture until they come on screen, and the other pictures aren't even laid out before that (`components/pixel/step-loops.tsx`). Activity had 1,469 animations and 11,600 hidden parts; now about 60 and none. They all go by the page's clock. Each is one strip of its pictures behind a small box, moved along by the script a picture at a time, while showing and hiding the parts made the browser paint and layer the page again at every step. Chrome could run the strip without the main thread, but while any animation runs it holds every touch until the screen's next refresh (about 10 ms).
- **Activity comes in steps of 40.** A month of updates was 1.5 MB of HTML and 8,400 elements. The first 40 are HTML; the rest is one small file, fetched with TanStack Query shortly before the button comes into view. One file and not one per step, because releases come minutes apart and steps from two of them would repeat or skip updates (`features/activity/feed-more.tsx`).
- **The podium's photos** come at 160px where that is sharp, which is most phones.
- **PostHog's slim build**, with only the parts the site uses. It sends the same events.

## Considered
- **Next's `inlineCss`:** the same idea with the unused rules left in. Those come with interface components no page uses yet, and their `:has()` rules made the browser check the whole page again whenever something was added to it: Activity froze for twice as long.
- **Only the rules each page needs, the full files taking over later:** smaller pages, but the takeover restyled every element and laid out all the text again, and a rule wrongly left out would show as a jump.
- **Skipping days below the screen on Activity** (`content-visibility`): Back would no longer return to the same row. Steps keep it, because the address says how many are open.
- **Starting React section by section** (`Suspense` around the lists): a point or less on the board, nothing on Activity, and React then hides the lists until a script moves them into place.
- **Leaving fonts until after the first frame:** fewer bytes before it, but every visit would start in Arial.
- **`font-display: optional`:** never swaps, so on a slow phone the first visit has no Bricolage at all.
- **Starting PostHog later:** short visits would go uncounted.

## What it came to
The Worker's pages in a lab on a MacBook Air, Lighthouse's phone profile, 27 Dec 2026, against `main` on the same day.

| Page | Before | Now |
|---|---|---|
| Board | 88 to 90 | 100 |
| LeetCode | 91 to 93 | 100 |
| Profile | 93 to 94 | 100 |
| Activity | 70 to 71 | 99 to 100 |

- **Students, the method, hackathons and the guide:** 100. Accessibility, best practices and SEO are 100 on all of these.
- **Activity** reached 97 to 99 with the whole month on it: each tick of a flame makes the browser go through the page's layers, so the cost follows the length of the page, not how the icons are drawn (plain groups instead of symbols changed nothing). Steps took it the rest of the way.
- **Cloudflare's own answer** comes on top in real life: about 0.1 s, and about a second for whoever opens a page first after a release (0015).
- A lower number from someone else's computer isn't by itself a regression: at half this Mac's speed the live board got 75.

## Keep it this way
The build fails if a page it drew uses a rule that was left out, or if Next has changed how it writes pages. The browser tests run on finished pages too (`web/test/site/serve.ts`), and one compares every element with and without the trimmed rules. A new font, a stylesheet loaded some other way, or a script in the head of a page is worth a Lighthouse run.
