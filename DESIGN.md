---
name: Builders of TIU
description: TIU students ranked on what they ship on GitHub and solve on LeetCode, where every rank explains itself. ("Builders of TIU" is a placeholder name.)
colors:
  signal-blue: "#2F5BEA"
  signal-blue-dark: "#5B82FF"
  signal-blue-wash: "#EEF2FE"
  signal-blue-wash-dark: "#131C38"
  ink: "#0A0A0A"
  page: "#FAFAFA"
  card: "#FFFFFF"
  quiet-surface: "#F4F4F5"
  secondary-ink: "#5C5C5C"
  faint-ink: "#737373"
  hairline: "#EBEBEB"
  rule-strong: "#D4D4D4"
  ink-dark: "#EDEDED"
  page-dark: "#0A0A0A"
  card-dark: "#111111"
  popover-dark: "#161616"
  quiet-surface-dark: "#1C1C1C"
  secondary-ink-dark: "#A1A1A1"
  faint-ink-dark: "#8A8A8A"
  hairline-dark: "#222222"
  rule-strong-dark: "#333333"
  rise-green: "#18794E"
  fall-amber: "#B54708"
  rise-green-dark: "#3DD68C"
  fall-amber-dark: "#F5A065"
  gh-0: "#EBEDF0"
  gh-1: "#9BE9A8"
  gh-2: "#40C463"
  gh-3: "#30A14E"
  gh-4: "#216E39"
  gh-0-dark: "#161B22"
  gh-1-dark: "#0E4429"
  gh-2-dark: "#006D32"
  gh-3-dark: "#26A641"
  gh-4-dark: "#39D353"
  lc-easy: "#1CBBBA"
  lc-medium: "#FFB700"
  lc-hard: "#F63737"
  lc-easy-ink: "#0E7C7B"
  lc-medium-ink: "#9A6B00"
  lc-hard-ink: "#C42B2B"
  lc-easy-ink-dark: "#2CC6C5"
  lc-medium-ink-dark: "#FFC01E"
  lc-hard-ink-dark: "#FF6B6B"
typography:
  display:
    fontFamily: "Geist, sans-serif"
    fontSize: "clamp(2.25rem, 5vw, 3.5rem)"
    fontWeight: 600
    lineHeight: 1.02
    letterSpacing: "-0.045em"
  headline:
    fontFamily: "Geist, sans-serif"
    fontSize: "1.4375rem"
    fontWeight: 600
    letterSpacing: "-0.03em"
  title:
    fontFamily: "Geist, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 600
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Geist, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.5
  body-small:
    fontFamily: "Geist, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
  label:
    fontFamily: "Geist, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 500
  number-hero:
    fontFamily: "Geist Mono, monospace"
    fontSize: "2.9375rem"
    fontWeight: 400
    lineHeight: 1
    letterSpacing: "-0.05em"
    fontFeature: "tnum"
  number-tile:
    fontFamily: "Geist Mono, monospace"
    fontSize: "1.8125rem"
    fontWeight: 500
    letterSpacing: "-0.025em"
    fontFeature: "tnum"
  number-row:
    fontFamily: "Geist Mono, monospace"
    fontSize: "15px"
    fontWeight: 500
    fontFeature: "tnum"
  number-small:
    fontFamily: "Geist Mono, monospace"
    fontSize: "0.6875rem"
    fontWeight: 400
    fontFeature: "tnum"
rounded:
  tick: "1px"
  sm: "4px"
  md: "9.6px"
  lg: "12px"
  xl: "16.8px"
  2xl: "21.6px"
  full: "9999px"
spacing:
  hair: "1px"
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
  2xl: "24px"
  3xl: "32px"
  row-min: "68px"
  container: "1200px"
components:
  card:
    backgroundColor: "{colors.card}"
    rounded: "{rounded.2xl}"
    padding: "20px 24px"
  button-outline:
    backgroundColor: "{colors.page}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: "28px"
    padding: "0 10px"
  button-outline-hover:
    backgroundColor: "{colors.quiet-surface}"
  button-ink:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.card}"
    rounded: "{rounded.md}"
    height: "28px"
    padding: "0 10px"
  board-tabs:
    backgroundColor: "{colors.quiet-surface}"
    rounded: "0"
    height: "44px with its 2px stepped edge"
  board-tab-active:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.card}"
    rounded: "0"
    height: "44px with its 2px stepped edge"
    padding: "0 14px"
  board-tab-idle:
    textColor: "{colors.secondary-ink}"
    rounded: "0"
    height: "40px"
    padding: "0 14px"
  range-option-active:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.card}"
    rounded: "{rounded.md}"
    padding: "6px 12px"
  filter-chip:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.card}"
    rounded: "{rounded.full}"
    height: "32px"
    padding: "0 12px"
  level-badge:
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    height: "24px"
    padding: "0 10px 0 8px"
  you-badge:
    backgroundColor: "{colors.signal-blue}"
    textColor: "{colors.card}"
    rounded: "{rounded.sm}"
    padding: "2px 6px"
  you-chip:
    backgroundColor: "{colors.card}"
    textColor: "{colors.ink}"
    rounded: "0"
    height: "44px with its 2px outline"
    padding: "0 14px 0 8px"
  search-trigger:
    backgroundColor: "{colors.card}"
    textColor: "#6b6c74"
    rounded: "0"
    height: "44px with its 2px outline"
    width: "44px with its outline: the icon alone, at every width"
    padding: "0"
  score-strip:
    backgroundColor: "{colors.quiet-surface}"
    rounded: "{rounded.full}"
    height: "6px"
---

# Design System: Builders of TIU

## Current system (Dec 2026 redesign, branch `redesign`)

This section wins over the older notes below where they disagree. The code is `web/src/app/pixel.css` and `web/src/components/pixel/`.

- **Layout first, style second.** The page answers the visitor's questions in order: who's top (podium), where am I (search), what stands out (the one-line "stands out for", the profile's parts). That line names a strength; it never claims to be the cause of the rank. The board starts inside the first screen at 1440×900.
- **One drawn scene.** The river with the Howrah-style bridge and ghat steps sits only in the board's hero scene, in its closing scene ("The run", below), on the welcome after claiming, and in share images. Don't put scenes behind cards elsewhere: repeated, the picture stops meaning anything.
- **White page, cool hairlines.** `--px-line` `#e7e7eb` between rows; an ink rule (1px `--px-ink`) starts each section, each level group and each rail block. Grey (`--px-wash`) is only for hover, inputs and small count chips. Never fill whole rows or cards with grey.
- **One accent.** Blue `--px-blue` marks "you" (row tint plus a 3px left bar), focus and nothing else. Activity uses GitHub's greens; LeetCode difficulty uses LeetCode's colours.
- **Green means fresh** (24 Dec 2026). The square beside "Updated", and what is new since your last visit: a small "New" tag on each new row of the feed, a "New to you" choice beside "All" (not "New", which reads as "recent" beside "New projects"), and a count on the Activity link (on phones a square on the menu button). It is the "You" tag's shape in `--px-fresh`, GitHub's green dark enough for white text. Red is not used: nothing here is urgent. New is judged by what this browser has been shown (`lib/seen.ts`), never by an event's date, and the marks stay for the visit. A first visit marks nothing.
- **Rising is said once, falling never** (24 Dec 2026). A board tells you how many places you rose since your last visit to it, on the line under the update time where others are asked to connect: the green tag with an arrow and the number, then a plain sentence. It is there for that visit. A rank that stayed or fell shows nothing. It always says "since your last visit", because the arrows in the rows count 7 days and the two numbers differ (`lib/rank-visit.ts`).
- **Say when, and keep it true.** The boards and the feed say when they last changed (`lib/updates.ts`), nothing about the next time: new work shows within minutes (ADR 0015). Where someone waits for something, the text says how long it really takes ("in a minute or two", "in a few minutes"), measured, never hoped for. No "live", no countdown.
- **Pixel icons, two tiers.** *UI glyphs* (arrows, search, filter, close, stats, links) are 12 cells on a 24-unit viewBox, one colour (`currentColor`), rendered at 12, 18, 24 or 36px. Pixelarticons (MIT) first. *Marks* (`brand-data.ts`, from `design/emblems/brand.py`) keep the 12-cell glyph grid but carry their own colours: LeetCode's black chevron, orange bracket and grey dash; GitHub only in its own ink (`#1F2328`, white on dark), because GitHub's guidelines allow the mark in black or white only; LinkedIn's blue tile with a white "in"; a sea-and-land globe for a personal website. These are the only blues besides signal blue, and they are always inside a mark, never a UI state. *The logo* is three rising bars in the colours of the levels a student climbs (seedling green, builder clay, top gold) on an ink baseline that follows the text colour; the favicon (`app/icon.svg`, written by the same script) puts it on a white rounded tile. On the board tabs only the current board's mark is in colour; idle tabs show it in grey. *Score-part icons* (the profile breakdown, its next step and the method page) are colour objects on the same 12-cell grid (`parts-data.ts`, from `design/emblems/parts.py`), each colour meaning something real: manila folder for projects, GitHub's merged-PR purple, a calendar of contribution greens, gold star and trophy, three language colours for breadth, a cardboard parcel for shipping, a brass clock, LeetCode teal for solved, LeetCode easy/medium/hard bars for rating, amber bolt for recency. The plain glyphs (calendar, clock, check, star) stay mono wherever they are UI. *Emblems* carry meaning a reader should feel, so they get colour: today the five level emblems (crown, flame, bricks, seedling, egg) in `emblems-data.ts`, generated from the maps in `design/emblems/` (`gen.py`, then `emit_ts.py`). Emblems are filled objects on a 16-cell grid, 3 to 5 tones per colour, edges in the darkest tone of the object's own colour (never black), light from the top left. They render only at 16px (a simpler drawing) or 32px and up (the full drawing), so every cell is whole pixels. Every ramp starts from a colour the site already uses (level tints, LeetCode difficulty, GitHub greens); blue stays reserved for "you" and #1. Before giving an icon colour, ask whether it names a thing (glyph, stays mono) or celebrates a state (emblem).
- **One play arrow** (Adarsh, 22 Dec 2026). Anything that plays or starts (a project's demo and video, the run's button) uses the shared `play` glyph through `PixelSprite`, never a triangle drawn in place. Its size follows its place: 12px in a small chip, 18px in the run's button, 24px on a video.
- **One page grid** (Adarsh, 22 Dec 2026, after Superteam Earn, where the header, list and sidebar share two edges on every page). Every wide page is a main column and a 300px rail 40px to its right (`--px-rail-w`, `--px-col-gap`); at 1440 that is 140–960 and 1000–1300. The board, activity and profile use it (the method page mirrors it, see its contents below); a page without a rail (an event's share page, the method title) still stops at the main column's right edge; the profile's scorecard puts "Rank" and the next step's payoff on the rail's edge; the footer's link lists sit in the rail. **The rail's first ink rule lies on the main column's first ink rule** (the board's first level band, the first day on /activity, the first section on the profile and method page), so the two columns start their content together and the space above the rail holds the controls the main column needs (tabs, filters, the title). When a new element sits beside another column, pick its edge from this grid first; anything between the lines needs a reason. Under 981px the rail stacks and these splits go back to even ones.
- **A long list grows by a button** (Adarsh, 27 Dec 2026: "why not have pagination or something in activity"). The boards and Activity end with how much is showing and one outlined button that says how many more it brings ("Showing 40 of 146 updates", "Show 40 more"), after Vercel's and Linear's changelogs. No numbered pages: new work comes in at the top every few minutes and would push rows onto the next page while someone reads. No endless scrolling: the footer would always run away, and nobody knows how much is left. Rows that are there never move or get swapped, the new ones follow, a day cut in two says its date once, and Back returns to the same row because the address remembers how far the list was opened. Filters and "New to you" always cover the whole list, not only what is showing. (`features/activity/feed-more.tsx`)
- **The students page is an index, not a board** (24 Dec 2026, after Wikipedia's A to Z lists). Names only, in the activity page's frame (letter where the day sits). No ranks, levels or photos: it exists so every profile has a link, and nobody should find themselves at the bottom of a list.
- **Pages for people arriving from search** (`/hackathons`, `/coding-at-tiu`, 24 Dec 2026) answer in the first paragraph, then show the numbers, on the activity page's frame. Every number is counted at build time; a sentence that would go wrong when the data moves doesn't belong there. Say what the data can't tell.
- **A hackathon has a page of its own** (27 Dec 2026): what it is in two sentences, where to apply, then its facts as tiles. What the organiser didn't say is said to be missing (a "?" on the calendar page, "Not listed yet"), never filled in. The list's names open these pages; the way out is the ink button there.
- **The gallery on `/projects` is pictures, not cards** (Adarsh, 27 Dec 2026: "visually each card looks so cluttered", then "useful/meaningful for viewers too"; after Framer's gallery and Vercel's templates). Three across, as on a profile. Under each picture three short lines that never wrap: the name, what it does in words anyone reads (written by hand in `lib/project-pages.ts`, a fact and never praise), and the maker with their tick and level. The whole tile is one link to the project's page, where the tools, stars and buttons are: among many, something nobody uses to choose what to open doesn't belong. Above them, the Activity page's switches sort by what a project is for (health, tools, money), not by what it is built with, each with its own small object in colour (a wrench, a rupee coin, a public hall; `parts.py`), and a folder starts the line under the title, standing on the words' baseline; one picture there is enough (Adarsh: "why not have icons/logos in the description + tags"). (`features/projects/`)
- **Cheer, why, talk** (Adarsh, Dec 2026, over many rounds). The heart is a flat grey switch at the end of a project's buttons, pink once it is yours; a cheer makes it crouch, jump and send up small hearts. It is not the footer's heart, which stays only there. "What did you like?" appears under it with four switches, each with an object that moves. How many said what, and who, is in the side column; the page itself never ranks anyone. A comment is a photo and then one edge for name, words and actions; answers hang on a dotted line. In the gallery the heart stands level with the project's name.
- **Six tags, then the rest when asked** (Adarsh, 28 Dec 2026: "so many tags to see at once"). The gallery's switches stand in one line: All, the six most used, and a plain "13 more" that opens the others and folds them again. A chosen tag always stays in sight. The project form shows all of them, because there you are choosing one.
- **A project's own page shows the thing first** (27 Dec 2026, after Vercel's template pages): the name, the gallery's one line, the buttons, then the picture across the main column and "About" under it (its README's opening, else the repo's own description), so nothing is said twice. The rail has two blocks: the people, then what it is built with and its commits and stars as a tile each. **The people who wrote it are listed, not only its owner** (Adarsh: "real people who contributed will be shown there"): a row each as in search, five at most, with the tick and the level's emblem after the name and the GitHub rank at the right edge of the line below. No bots. Someone who isn't on the site is their GitHub account and a pixel picture. It ends with three of the gallery's tiles: the maker's others, then ones for the same thing. No back link above the name (Adarsh, the same day): the menu marks Projects, and the page ends with a link to all of them. Only hand-picked projects have a page (ADR 0017).
- **The project form shows what it makes** (27 Dec 2026, after Product Hunt's and Devpost's). One choice first, the repository; the rest then arrives filled in, and says where it came from until it is changed. The fields are in the main column under two headings, what is needed and what is worth adding; the rail holds the gallery's own tile as it will look, the one button, and what is still missing. An error stands under its field and the cursor goes there. No steps and no progress bar: it is one screen of questions. A box that takes a repository has GitHub's mark in it. Each tag has an object of its own with its own motion; "Other" and tags people write have a blank steel label until we draw them one.
- **The README badge is offered when it has just been earned** (31 Dec 2026): on the welcome it stands in the sky under the buttons, as it will look, with a few words above it that say what it is for, and a copy icon as the last cell of its own plate (Adarsh, 31 Dec 2026: a loose button beside it had "no consistency", and two lines inside one looked weird; after pkg.go.dev and Vercel, whose copy is an icon at the field's end), which says what it does when pointed at and, on phones too, where to paste it once pressed; the buttons above keep that plate's two edges; on a project's page its maker, and nobody else, finds the project's own under the picture (its name and the projects folder on the same plate). Neither shows the code; the profile, where people come back for it, does.
- **The README badge shows a rank only in the top 50**, and the level otherwise (`lib/badge.ts`): people put it on their own page, so it only says what they'd be glad to show.
- **Board tabs are a segmented control** (Adarsh, 22 Dec 2026, after GitHub Trending; replaced underline tabs once the "Ranked by" note was gone and the tab rule, the column-label rule and the first level band's ink rule stacked within 100px). A wash rail; the current board is solid ink with white text (see "Switches and buttons" below; it was a white segment on a rounded rail until 24 Dec 2026). No rule under the tabs: the table starts at its column labels, 22px below. Filter sits on the same line at the rail's 44px height, right edge on the table's edge. On phones the segments split the width evenly and Filter goes below, left. Every segmented control is this one (Adarsh, 24 Dec 2026, on Active/Everyone: "doesn't have visual design consistency with others + the size is also not same"): the same rail, segment, 14px medium text and 44px height, whether it holds links or a pick of two; never a second, smaller version with a border. Signed in on a phone, Filter is its funnel alone, so your "You" chip fits on its line (under 390px the chip drops its photo). When choosing between a rule and space, count the rules a reader meets in the first 100px of a table: two (labels, first group) is the most it should carry.
- **Switches and buttons** (Adarsh, 24 Dec 2026: "this switch styles are simple, if you see header acct dropdown and all designs its different"; chosen over an outlined version after looking at how 8bitcn, RetroUI and Mistral do it). Square, 44px, with the header plates' stepped 2px corners, in two kinds you can tell apart at a glance. **An outline means a button**: white with an ink outline (Filter, the "You" chip, and Filter's panel, which is the same plate let down under it, with square pixel checkboxes). **Ink on wash means a switch**: the pick is solid ink, the rest flat wash with no outline, so a row of controls above the names doesn't become a row of black boxes. Picking one of many (the Activity page's kinds) is a switch too: the same segments set 8px apart so they can wrap. Photos of people in the list stay rounded. **On settings and the claim screens every control is a plate too** (Adarsh, 24 Dec 2026: "many components here can also be visually get changed"): buttons (`px-btn`) are plates on every page, with nothing to add; put `px-plates` on the container and its chips take the same 44px box. The main action is solid ink, undoing is red, and on a night sky the ink turns white. A list whose rows each have one thing to do gives it the same ink plate (Adarsh, 27 Dec 2026, on the hackathons' "Add to calendar": the black one, like Connect GitHub), on the column's right edge and at one height in every row, so the buttons read as one column; on a phone it goes under the row's facts. Two places use the plate a size down so they don't outrank the page's main buttons: the links under a name (36px) and a project card's buttons (40px, 44px on phones). A list opens as the account menu's panel under its button, the pick in solid ink: it is still the browser's own `<select>` (customizable select), so phones and older browsers show their own. Tiles are the switches' flat wash with the same stepped corners and no outline, so only what you can press is outlined. Tags are square. Pop-ups and the claim card are plates.
- **A board row names a person once** (Adarsh, 22 Dec 2026, after Kaggle, Chess.com, Stack Overflow and GitHub Trending). Line one is the name with the accounts they linked as small grey marks after it (inline like a chess title or flag; grey so they never compete with the name, and because they are not links here, the whole row opens the profile). A website is Pixelarticons' line globe there (`i-web`), not the colour globe, which greys to a blob. Line two is what they stand out for, as on phones. No @handle: it repeated the name for 85% of people, and only GitHub itself, where the handle is the address, shows both. The handle stays on the profile and in search. The "Stands out for" column folds into the Student column; the numbers span both lines. Compact rows ("around you") show the level on line two instead.
- **Levels are dividers, not pills.** On the board a level shows once, as a divider row where the level changes (like league zones). On the profile the level is its emblem and name with no fill or border, as tall as the numbers beside it, so it never looks like a button.
- **Boxes mean you can act.** A section starts with its ink rule and heading; its content sits under the rule with no second frame. Only clickable things and the LeetCode tip on the profile get a bordered box.
- **The way to the source** (Adarsh, 24 Dec 2026, after shadcn, Supabase, Twenty and 8bitcn, which all put a quiet star count just left of the main button). The header carries a plate with a star between search and Connect GitHub. It is a star, never GitHub's cat, because Connect GitHub beside it already has the cat and means something else. It says "Star" until there are 10 stars, then the number, because a small number only says nobody has starred it. The star is GitHub's own unpressed outline and fills with gold on hover. The count is read at each sync, never from the visitor's browser. At 960px and under the header has no room, so phones get it in the menu and in the card that ends each board's rail, which also says why: merged code counts on your own score. Don't add a third ask on a page, a banner or a pop-up.
- **Icon motion** (Adarsh, 22 Dec 2026, after lucide-animated.com). An icon may play one short motion when the link, button or label it sits in is hovered, and the motion says what the icon is: the logo's bars grow from the baseline, the GitHub cat hops, LeetCode's bracket closes on the dash, LinkedIn's "in" hops, the globe turns once, an event drops onto its day in the calendar, the crown glints (a white diagonal), the flame sways, the top brick is set down, the sprout pushes up, the egg wobbles; on /projects the wrench turns, the heart beats, the coin flips, the house lights up, the hall's columns go up, the book opens, the pad's buttons press and a sheet slides out of the folder (`<PartMark />`; Adarsh, 27 Dec 2026: "all the icons you make animatable? make sure it is", so a new icon comes with its motion). A phone plays a switch's once as it is chosen. One-colour glyphs (search, users) hop. It is drawn as sprite frames on the icon's own grid (`design/emblems/anim.py` writes `anim-marks.ts`, `anim-emblems.ts` and `anim-emblems-lg.ts`), shown in steps, never tweened or rotated, so every frame sits on whole cells; 3 to 10 frames, 40 to 80ms each, 0.25 to 0.45s in all, once per hover. CSS only (`components/pixel/anim.css`): hover-capable pointers only, never on keyboard focus, nothing under reduced motion. Where: the header and footer logo, board tabs, the header search, profile links, "Add to calendar", the level filter options, the big level pill on the profile and the level band rows on the board (the exceptions that are not links: headings a visitor stops on, a handful per page, so they may celebrate; marked `.px-anim-host`). Ambient motions loop: the flame, crown and egg emblems wherever they appear (Adarsh, 22 Dec 2026: rows, bands, filter, side panels, pills, feed), and the globe only on profile links, because they are what the thing always does: fire burns (nonstop, 110ms frames), the world turns (nonstop, 1.5s a turn), gold catches light (a glint, then 2.5s of rest), an egg about to hatch twitches (a wobble every 3.7s, so it never syncs with the crown). Actions (laying a brick, a sprout pushing up, a hop, the bracket closing, the logo's bars) play once on hover, since repeating an action reads as a glitch. Loops are generated into `anim-loop.css`: a looping icon (`<LoopIcon />`) is a strip of its pictures seen through a box one picture wide, moved along one picture at a time, so no frame may reach outside the icon's own box. The 16px emblem frames live once in `<EmblemFrameSprite />` (root layout) and every emblem references them with `<use>`, so a 50-row board stays light. Not on things people hover dozens of times (board rows, search results, feed rows), and not on other icons that do nothing when hovered (score parts, small level pills, the method page), where motion would promise a click. Animated marks use `<PixelMark />`; rows keep the still sprite.
- **Links to other sites say what they are** (Adarsh, 22 Dec 2026, after thatsmeadarsh.com). A mark in front (the site's own favicon, mirrored at build time, or the GitHub, PR or globe mark), the label underlined in `--px-line-2`, a pixel arrow after for "opens elsewhere". Used for the work in feed rows (`.px-fd-ln`). In-site links (names to profiles) stay plain. In a narrow column, show only the one link that matters most.
- **An arrow has to say something** (Adarsh, 27 Dec 2026: "make sure we are not putting just for the sake of putting"). After a text link (`<LinkArrow />`), right means "you have seen part of this, here is all of it" on this site (All activity, LeetCode board), and up and out (`out`) means another site, where nothing else says so (All repositories, Pick a first issue, a news source). The two never swap. The arrow takes the link's colour, keeps the underline and stands still. None on: explanations ("How levels work"), links inside a sentence, names and rows, the header, menu and footer, buttons, and links that already carry a mark. One cue each.
- **The menu on phones and small tablets.** Up to 800px (Adarsh, 29 Dec 2026: a tablet gets the menu, not smaller links) the header keeps the logo, search and profile; every page link lives in the menu (`mobile-menu.tsx`), a list under the header with each link's mark. The current page is heavier with an ink square at the right edge; nothing fills past the column edge.
- **One owner for a size.** A photo whose size changes by layout takes it from CSS (`Avatar fluid`); an inline size beats the stylesheet and squeezes the photo when a column narrows. On narrow phones prefer wrapping or moving a part under the line to cutting words that carry meaning.
- **Hover only where there is hover.** Hover fills sit inside `@media (hover: hover)` so a tap on a phone doesn't leave a fake selected state.
- **A pressed link answers where it was pressed** (27 Dec 2026, after issue #89: on a slow phone a tap looked lost for seconds). The mark comes at once and stays until the page is there (`data-opening`, `components/site/opening.tsx`): a board row darkens inside its own edges, a podium plate goes down 1px, greys and underlines its name, a name in a list is underlined. Only a wait of over half a second adds a run of ink cells along a row's bottom edge, so a quick page never flashes. No bar at the top of the page: the eye is on the finger.
- **Numbers people compare must agree.** A line next to a count says how it relates ("7 of 21 projects are live").
- **A profile opens simple** (Adarsh, 22 Dec 2026, after a visitor called it "very flooded": "people should understand any data in first 3s of view, so keep profiles simple, we already made home page so good"). The order is who, how good, what they did, what they built, how active, what's new. Everything that explains the score (the board drawing, next step, points, LeetCode's parts, neighbours, rank over time) is under "All stats", which only adds below and never rearranges. The four facts (`glance.tsx`) share one shape: label, one value, one row of cells, a few plain words; the cells take the level's colour, which now belongs to the emblems, the board drawing and these cells. What someone did is one sentence (`lib/summary.ts`; Adarsh, 27 Dec 2026: "in between the line, add icons, like before TypeScript have the logo"): each thing it names has its own picture before it, in colour, and never parts from it at a line's end. It avoids GitHub words, never says a zero, and is also the page's description in search, so the two can't disagree. A new fact goes under "All stats" unless a first-year gets it in a glance. The owner alone sees their next step in the simple view, in the "you" blue. No drawn scene here: a brick skyline of the year was mocked up and dropped the same day, because it had to be explained. **Recently is a timeline** (Adarsh, 22 Dec 2026: "use timeline component here from component libs from my bookmarks"; `components/site/timeline.tsx`, adapted from HextaUI): each moment has its kind's colour icon on a line of squares, and the line starts at the year they joined GitHub, so one event still reads as a timeline. **The view ends with Recently** (Adarsh, 23 Dec 2026): the "Behind the numbers" cards under it were removed, because the Simple / All stats switch already leads there. The choice is `?view=all` in the address, else the visitor's last one (`view.ts`, ADR 0011).
- **The profile's scorecard is one ruled table** (22 Dec 2026, after Kaggle's unboxed tier; it replaced a stat strip with two boxed callouts under it). Level, BQ and rank on top; the board and the next step below. Each fact sits in the cell whose question it answers: the gap to the next person is under Rank (at #1, the lead over #2), and "Next step" holds only something to do. **Nothing here repeats "Where the points come from"** (Adarsh, 22 Dec 2026, on a "Full marks in" list: "just repeating how you got the marks"): no part scores, only what the page doesn't say elsewhere. The next step is the drawing's ground, below. *(The strip is now the four facts above; the gap to the next person and the rank within a year moved to "Around" under "All stats".)*
- **The next step is a plate, not a paragraph** (Adarsh, 22 Dec 2026, on it as plain text under the drawing: "do you think people will look to that section??"). It is the one thing on the page a student can act on, so after the drawing's colour it gets the strongest shape we have: the header search's plate (white, 2px stepped ink outline, ink end), the step at 26px with its part's icon at 36px. It sits close under the drawing, and the photo above says whose step it is. The ink end, on the rail's width, holds only what the step earns: the rank (`lib/payoff.ts`: the smallest amount that moves them, at the lowest value the scoring gives it, ties counted against them), or, when no fair amount moves it (3 of 307), the BQ it adds. One plate a page besides the search: a second would cancel both. The scale's numbers sit under the level names, so nothing comes between the photo and the plate. (`next-step.tsx`)
- **Everyone on the board is a square each** (Adarsh, 22 Dec 2026: "improve this data visualisation in a stunning way"; it replaced a 300px grey bar chart). Under the numbers, across the full width: a square per student in columns of a quarter BQ, by the same rule as "This week" (draw the unit the sentence counts). Each level's squares take their colour from its emblem, under the emblem, name and count, so colour never works alone; these five colours belong to this drawing and the emblems, nowhere else. People stand with the level they have, not the one their rounded BQ suggests, so the counts match the board's. Squares are flat: a lighter or darker one would read as "more", as it does in GitHub's greens. This person is an ink square, and their photo points at it from wherever there is room (Adarsh, 22 Dec 2026: "why not have it there depending upon the scenarios"): above a low pile, beside a pile that is already the tallest so the drawing doesn't grow for it, and under the axis, standing on the plate, only when squeezed between taller piles. In a pile they stand where they can be seen; on a single line they keep their exact place. A photo may stand on the drawing because nobody takes it for a bar; a plain line there reads as the tallest one. The place their next step earns is an open green square, because nobody stands there yet, with the new rank placed the same way, clear of the photo, and left out when it doesn't fit (the plate says it); with no move to make, their own square is the green one. Pointing at a square says who it is, and a click opens their profile. It piles up once on load, a line at a time, left to right, then the photo lands, then the target. Further right is always higher, down to the square, so #1 is the last one (Adarsh, 22 Dec 2026, on #2 standing past #1). Inside a level every gap is the same 1px and the bottom line has no holes: a column short of three takes the next people up, at most one column over, so white space only means the next level. Squares are whole pixels at every width: 8px, three to a line, down to 3px, two to a line, on phones. (`field.ts`, `field-chart.tsx`, `field-hover.tsx`)
- **Rank over time is the board, day by day** (Adarsh, 27 Dec 2026). A row per place, a line per person who holds one today, ending at their photo: this student's in ink, the others grey, so a climb shows whom it passed. After nivo's bump chart. Smooth 3px lines with a small square box for each day read (Adarsh's pick over round dots, over the same line laid out in squares, and over jagged pixel lines, which were "very steep"). A line takes the whole way between two days to move and never passes a rank that was held, and only as many of the last 30 days are drawn as leave each move about 100px (84 on phones), evenly apart, each with its date. Before those, a library's smooth areas and a filled pile of squares were turned down too: most students move about two places in ten days, so a filled area is weight with nothing to say. Six places or more apart, a row each would be a tangle, so the line is alone with its best, worst and today numbered. The heading's line says today's rank and the change with the board's own arrow; pointing at a day (or the arrow keys) puts that day there. Before styling a chart, look at how much the real numbers move, then pick the form. (`race.ts`, `rank-chart.tsx`)
- **Projects show the thing itself** (Adarsh, 22 Dec 2026: "people visit this to see what projects the person has made and what they should visit, github or live"; after Vercel's templates and Magic UI's portfolio). A gallery three across, chosen by Adarsh over rows and a lead project: a real picture (the live site's first screen, else the README's demo video, else its first picture; `pipeline/src/projects.ts`, ADR 0009), the name with its stars, two lines of description, what it is built with (real logos with names, framework first, language last), then buttons: Live site in ink, Demo, GitHub. The card is not a link, so it has no box: words and buttons sit on the cover's own edges, which also gives a 260px column its full width. Only the buttons are links, and a video's cover, because its play button asks for a click. Beside two other buttons GitHub is its mark alone, so the buttons never wrap. A project with no picture gets a cover that says what it is built with (`project-cover.tsx`): its framework's logo on a white tile over dithered hills in the language's colour, seeded by its name; never an empty frame, and never a drawing that has to be decoded (pixel houses drawn from commits were dropped the same day). Projects with a picture come first. No score notes for visitors; the parts above explain the score. The owner alone, signed in, sees why a project doesn't count yet, in the "you" blue under its stack (27 Dec 2026, after a student took their zero for a sync bug). A site that doesn't answer gets no Live button.
- **A photo of a person is a rounded square, never a circle** (Adarsh, 27 Dec 2026, on circles beside "by": "to make stuff consistent"). The corner is 28% of its size, the boards' 10px on 36, and comes with `<Avatar>`, so a new place needs nothing. Framed photos (the podium, the "You" chip) keep their square frame.
- **Avatars without a photo** get a 5×5 mirrored pixel identicon (GitHub's convention), not a gradient.
- **Copy is sentence case.** Proper nouns keep their case (TIU, GitHub, LeetCode, BQ). Mono is for standalone numbers and handles only; captions, labels and sentences with numbers in them are sans.
- **Hero scene** (Adarsh, 22 Dec 2026: direction B of `design/prototypes/hero/`, then "make it full screen and moving"). The board opens with the river at Kolkata drawn in pixels across the full width, behind a transparent header: sky with a sun and streaky clouds, the far bank, a Howrah-style bridge, the river with country boats, and ghat steps in front, ending in an uneven pixel edge that dissolves into the page. It replaced a separate podium card that repeated rows 1–3 and outweighed the headline. The title is a short statement with a full stop, never a question ("Where TIU ships."), in Bricolage Grotesque; the subtitle says who is ranked and on what in two lines that stop before the bridge, with numbers as data (Geist Mono, ink). The top three stand on the ghat at the column's right. It is drawn by `components/pixel/river-render.ts` at one scene pixel per 4 CSS px (3 on phones), so every cell is whole; far things take the sky's colour (aerial perspective) and only the near ghat and boats keep their own. Motion is ambient and constant: clouds drift in two layers, birds cross, the water breaks up the reflections and glints, boats drift and bob. About 20 frames a second, in whole-cell steps, on its own layer; it stops off screen and in hidden tabs, and reduced motion gets one still frame. Geometry (horizon, ghat, edge, sun) is set by CSS variables on `.px-sky`, so layout and drawing agree. A day turns in a loop, not by the clock (Adarsh, 22 Dec 2026: "the sun moves, moon arrives"): one turn is 150 s and starts late in the afternoon, so a visitor sees the sun set within about 15 s. The sun rises inside the bridge's open middle span, arcs up and sets through Howrah's truss; then a crescent moon does the same (`--sky-arc` keeps the arc below the subtitle on phones). Four keyframe paintings (dawn, day, dusk, night) are crossfaded by the sun's height; everything that follows the light is drawn per frame: the halo, a wide haze over the horizon when the sun is low, its path on the water, stars fading in one by one, windows lighting one by one, the bridge's lamps coming on in a cascade from the near bank, every light stretching into the river, boats' lanterns. The text and the header switch to light when the sky behind the text is dark (per keyframe, with hysteresis, a 1.2 s colour change), not by the hour. `?sky=dawn|day|dusk|night` or `?sky=0.48` pins a moment for review; reduced motion shows a still midday. The bank is Kolkata's riverside: far towers in the sky's colour, colonial blocks with window grids and parapets, a domed building, a three-spired temple and tree clumps; the bridge is a cantilever truss after Howrah Bridge (braced towers, K panels, a lower chord); near clouds are three-tone cumulus (lit top, body, dithered underside), far ones thin streaks.
- **Hero scene, drawn as light in our own colours** (Adarsh, 22 Dec 2026). Every cell gets a brightness level on a ramp of 21 shades from the hour's darkest to the page's white, and each 4px cell is filled with a 1px ordered dither between the two nearest shades, so gradients, glows and mist come out soft and printed while shapes keep the cell grid. Each time of day has its own ramp (`river-sky.tsx`): Kolkata sky blue by day, lavender and peach at dawn, indigo to orange at dusk, navy at night, blended as the sun moves, with its own levels per thing (sky top and horizon, bank, bridge, water, clouds, ghat) and its own sky curve (dusk keeps its glow low, behind the bridge, not behind the subtitle). The ghat's stone has a separate ramp (sandstone by day, grey-violet under the moon), so the coast never melts into the river or sky at night. Water and clouds are long horizontal strokes; glows are separable gaussians added in level space. The plinths stand straight on the ghat's tread (no footing slab) with a contact shadow along their foot. The mist lies only below the coast and rises to white along a broad, uneven edge. Text and header are ink on the light day and dawn skies and white at dusk and night, switched by how dark the sky behind the text is.
- **Hero scene, after the design review** (22 Dec 2026). Text is ink or white by measured contrast against the sky behind the kicker, title and subtitle (worst row for each, `sky-model.ts`), not by the hour; the same table sets the colour before first paint for pinned moments, and the slow colour change plays only while the sky turns (`data-turning`), so header hovers keep their own timing. Clouds fade where they cross the text or the header, birds fly below the subtitle, towers under the text column stay below its last line, boats keep to open water (left of the ghat on desktop, above the plinths on phones), glows ease off under the sun's level instead of clipping to white, every ghat step ends at its own riser with river beneath, and the mist blends the water's own colour to white. The scene has no Pause button (Adarsh, 22 Dec 2026; reduced motion still gets one still frame) and its own clock, so it resumes where it left off. The podium sits on the page's gutters; the whole figure is the link; on phones the score shows its unit.
- **Motion that never stops must cost almost nothing** (Adarsh, 22 Dec 2026: "optimise as much as possible without compromising the quality", measured on an M2). The hero's river is drawn in a worker, started by a small inline script at the end of the hero instead of by React, so it neither waits for the page's code nor slows it; only cells that changed are painted, and the sky and bank on every other frame. It draws 15 times a second (10 on touch screens), less when a device is slow, and rests off screen, in a hidden tab and while a finger scrolls. The endless pixel loops (flame, crown and egg emblems, the globe, the cat) stay plain CSS, but `step-loops.tsx` takes them over and moves each one only when its next picture is due and only on screen: as plain CSS they made the browser redo styles 60 times a second and cost more than the river. The icons go further: each is a strip that steps along (`<LoopIcon />`), so a step moves one drawing that is already painted. They aren't left to the browser to run: while any animation runs, Chrome holds every touch until the screen's next refresh. A new endless icon should be one of those; any other endless drawing should jump between pictures with `step-end`, so it is picked up too. The scene fades in over the CSS sky in 0.24s.
- **The run** (Adarsh, 22 Dec 2026, after Mistral's cat runner). Both boards end in the hero's river again, full width, directly above the footer, and it is a small runner game. The footer under it holds the links to the method, the source and the credit on every page. The band comes out of the page's white and ends at the ghat's edge, which is the top of the footer's wall. This is the one exception to "one drawn scene": it closes the page the hero opened, in the same light and the same ramps. The runner is a white cat (Adarsh, 22 Dec 2026), the same one that sleeps on the activity card: wide face, round body, short legs. Until Play it sleeps in the card's pose, mirrored (one drawing, `components/pixel/cat-asleep.ts`), tail on the stone, breathing. White reads against the river by day and by night. Its crouch is a pose of its own (ears flat, eyes narrowed, belly low), not the run squashed. While running, the day leads at the title's size and place, so it stays put when the run ends; under it the commits (their green square, which hops on a pickup) and the best run with a bar in scene pixels that fills towards it and turns gold once passed. The result keeps that same line in the same place, never a sentence of numbers. Key hints are small keys in the buttons' shape, and the focus ring follows the stepped outline (white after dark). Its buttons are cut on the scene's grid: corners stepped by one scene pixel, a darker lip that closes when pressed (and stays closed while Sound is on), and only here, on the drawn scene. Things leave the scene only past its left edge, however wide the screen. Obstacles are also toys, Mario's half of the game: land on tea cups (they smash, as clay cups do after tea) or on a crow and the cat bounces, a chain in one go being worth 1, 2, 4, 8; a jump under a parcel knocks it open for commits or an ilish, which forgives one crash; a tram's roof is a road. The Chrome dinosaur's half is the one-button pace that keeps rising. Crows fly the whole way in: high and beating, a glide down, level for the last half second. Every course must be runnable without a spare life (the test takes them away). Everything on the course belongs to Kolkata or to the site: clay tea cups, the podium's brick, the yellow Ambassador, house crows, and contribution squares in GitHub's greens; the score is the day of the streak. Words sit left on the page grid, in the same place for start, pause and result, never in a box over the game. Rules live in `features/run/run-world.ts` (pure, with a test that plays 90 s courses to prove they can be run), drawing in `run-game.ts` and `run-scene.ts`, sprites in `run-art.ts`. It loads only near the screen, holds the keyboard only while it has focus, pauses when scrolled away, is silent until Sound is pressed, and is one still picture under reduced motion until someone presses Play. `?sky=` pins its light too. It shares one hour with the hero (Adarsh, 22 Dec 2026: "why not have consistent day and night"): it opens in the light the hero was left in, a run turns the day on from there, and the hero carries on from where the run ended (`components/pixel/sky-hour.ts`).
- **The run stays awake** (Adarsh, 23 Dec 2026: "our mind goes into auto mode"). Three rules, before adding anything to the game. *One number:* every commit is a day on the streak, so the big day is distance and commits together, and the greedy line is worth taking. *The meter is a week:* seven contribution squares beside the commits; full, the cat gets the zoomies for 4 s (faster, smashes what would end the run, commits double). Bounces fill it three times as fast, so playing safe earns it about every 20 s and playing well sooner. The time left is shown on the cat, where the eyes are: a contribution graph streaming out behind it, or on a phone, where that is off screen, the week riding above it. *The course comes in waves:* a build-up, a rush, then a calm stretch of commits with nothing to hit; new patterns join by wave, never by speed, because a phone tops out slower. A surprise always warns first: a white "!" and a sound mean "watch this one" (a crow coming in low, to be jumped; a taxi that comes at the cat or lurches and brakes) and nothing else uses that mark. Don't answer boredom with more speed or more obstacles: that is harder, and still automatic.
- **The wall** (Adarsh, 22 Dec 2026: the footer should be "part of what we are making", then "blend the game with the footer, like the floor", then "the footer content itself on the brick"). The footer is a brick wall, edge to edge, with exactly one brick per listed student, and its content sits straight on the brick. On the boards the run's floor lies on it, so river, ghat and footer are one picture with no white between them; while the cat runs the brick goes by with the floor and darkens with the night, and when the run ends it comes back. Other pages have no river, so there is no floor either: the brick itself comes out of the page's white along a dithered edge like the hero's foot (a strip of the stone floor there was dropped the same day, because without the cat it meant nothing). The brick is the podium's clay in the floor's shade: deep and close in tone, because words lie on it; every tone in it gives the text at least 4.5:1. The name is the one heading; the rest is plain links in the rail and the credit. The count is a quiet fact, never captioned: a line explaining the bricks, with your own brick in blue, was dropped because it had to be decoded (Adarsh, 22 Dec 2026), and so were the data's date and the scoring version, which the boards and the method page already say. The count stays exact at any size by choosing the course height from the footer's area and cutting a few bricks in two (`wall.test.ts`). Tried and dropped the same day: a wall with a stepped, unfinished top ("makes the footer look incomplete") and the name painted huge across it. (`components/site/wall.ts`, `wall-view.tsx`, `wall-slide.ts`)
- **The credit and its heart** (Adarsh, 22 Dec 2026). The footer's last line, centred: "Built with", a pixel heart in place of the word (screen readers get "love"), "by", Adarsh's photo in the board's rounded square at the line's height, and the name, linked to thatsmeadarsh.com. The heart is 16 cells of 2px in `#F12B93`, a pink used nowhere else. It is alive, not looped: it blinks every 4 to 8 seconds, its eyes move one cell towards a pointer within 320px, it settles now and then, and a tap gets a hop, a wobble, a squish, a spin or a loving hop, never the same twice running; five quick taps make it dizzy. It stands on springs and gravity, and every pose is worked out afresh in whole cells, never scaled or rotated. Our own code, checked frame by frame against the original. Its script loads only near the screen, asks for frames only while something moves, and under reduced motion only the face answers. It belongs to this line and nowhere else. (`components/pixel/heart.tsx`, `heart-body.ts`, `heart-life.ts`)
- **Share images** (22 Dec 2026) are the site, not a card about it: the hero's river by day, printed from the real scene (`scripts/og-scene.mjs`, run again when the scene's drawing changes), words in ink straight on the sky, clear of the skyline and the bridge. Every page has its own, and what stands on the ghat says which: a board's own top three on their plinths (GitHub and LeetCode each); the feed's last three people side by side, because it isn't a ranking; the five levels as rising steps for the method; the sleeping cat on an empty plinth for places nobody has taken yet (join, claim, settings). A profile's, an event's and a claim link's give that person a plinth of their own with their level's emblem in the brick. They say only what someone would be glad to send: a newcomer's has the name, the level and what they stand out for, with no score, rank or week count, and a claim link never shows a score. A new page needs its own `opengraph-image.tsx` from the pieces in `features/og/card.tsx`; the browser test checks they all differ. Big type first: they are mostly seen as a thumbnail in WhatsApp.
- **Hero text** (Adarsh, 22 Dec 2026). The title leads; the subtitle (500, so it holds on the textured sky) and the update line follow under it, clear of the skyline.
- **The hero's button on phones** (Adarsh, 27 Dec 2026, chosen over a row above the board). Up to 640px, someone who isn't signed in gets one ink button under the subtitle, with GitHub's mark: "See your rank" on the GitHub board, "Claim your place" on LeetCode's, because connecting GitHub doesn't give a LeetCode rank. It turns white when the sky is dark. It takes the update line's place, because both together reach the skyline; signed in, or after "This is me", the update line is back. The header's Connect GitHub, only an icon at that width, steps aside with it (Adarsh, 27 Dec 2026), so one screen never asks twice; every other page keeps the icon, because it is the only offer there. Nothing is written under the button: a second line would run into the bridge. Wider screens keep the sentence with the link.
- **Type:** Bricolage Grotesque (`--px-display`, Adarsh, 22 Dec 2026, after General Sans felt off and Geist Pixel was turned down) for what titles something: the wordmark, page titles (600, 68px in the hero, -0.035em), a profile's name, section and card headings (17px and up, -0.02em), level names shown large, the run's titles, dialogs and share images. General Sans for everything read or pressed: body, rows and the names in them, project names, buttons, questions, and any heading of 14px or less. Choose by the job, not the tag. Body is 15px; Geist Mono for every number; Pixelify Sans only on the podium label and the "You" and "New" tags (the podium's places are drawn into the scene).
- **Small delights, borrowed with care** (Adarsh, 22 Dec 2026). Take the idea, not the picture: each place gets a drawing that says what that place is. The sleeping cat (`components/pixel/sleeping-cat.tsx`) is the runner's white cat, drawn for this site: it lies flat on the card's ink rule as on a ledge, a paw and its tail hanging over, and breathes, flicks its tail and snores a whole cell at a time. It belongs to the leaderboard, on the first side card of each board, and nowhere else: "Lately at TIU" on GitHub, and on LeetCode (Adarsh, 24 Dec 2026: "why cat not there in leetcode like github??") Climbers, or the problems card while nobody has climbed. One cat to a page (it was on the 404 for an hour; Adarsh: "why using the same cat there too"). The podium means the top three and nothing else, so it isn't used there either. The 404 is an empty contribution graph across the page with 404 in GitHub's greens ("Nothing shipped here."), breaking up into the page like the hero does; pointing at it commits squares that fade again (`empty-year.tsx`). Left alone, a stray commit appears about once a second and doesn't stick. When the address looks like a mistyped profile it offers up to three students, with handle and rank because names repeat (`features/search/did-you-mean.tsx`); when nobody is close it says nothing. The tab title changes to a short, friendly line while the tab is hidden, never a claim about the board ("someone passed you") we can't back. Profile links stay `prefetch={false}`; one page-wide listener (`hover-prefetch.tsx`) loads a page when its link is pointed at, touched or focused.
- **The cat has a life** (Adarsh, 22 Dec 2026, after the desktop pet on rinkitadhana.com: "full of emotions at different stages"). The cat on the boards is lazy first: left alone it only ever sleeps, and never gets up unasked. Everything else answers something a person did. Rest the pointer on it and it opens one eye; stroke it (back and forth, three turns) and it purrs, or hops with hearts if it is up; poke it and it yawns, stretches and waves; poke it three times and it is cross; pick it up and it hangs there frightened, more so high up; let go and it falls to its own ledge if that is underneath, else to the foot of the window. A short drop is a "Hmph.", nearly half the screen makes it cry. Then it strolls a little and takes itself back to bed: a leap if its ledge is in sight, off the side of the window if not, so it never stays in anyone's way. It says at most one short line at a time, in a speech box cut on its own 4px grid, always about itself and never about a student. The reference's behaviour was borrowed, not its art: every picture is ours (`cat-poses.ts`; one head, a face per feeling). On a phone a tap wakes it and a held finger lifts it, so a swipe that starts on it still scrolls. Under reduced motion it answers with one still picture and goes straight back to bed. Asleep it is the server's drawing and nothing runs. (`components/pixel/cat-life.ts`, rules in `cat-mind.ts`)
- **This week is one square per student** (Adarsh, 22 Dec 2026, direction A of five). The rail card's sentence counts students, so its picture does too: a column per day, a square per student who pushed that day, in GitHub's greens by quartile of the week, darkest at the foot. It replaced a 12-week contributions bar chart that didn't match its own sentence and that one very active student could tilt. When a card has a sentence and a chart, draw the unit the sentence counts. The dates sit at the heading's right, the count is set large on the left over "students pushed code", with its change on the right, the board's movement arrow and number over "vs last week"; numbers share one baseline and labels another (Adarsh, 23 Dec 2026, direction C of three, after a look at how stock and crypto pages show a change); and pointing at a day puts that day in the caption's place. Squares are whole pixels; busier weeks fit more to a line instead of growing the card. Don't promise a feature on a date ("Biggest movers show here from…") before it is built. (`features/board/week.ts`)
- **Problems solved is a pile of squares** (22 Dec 2026). The LeetCode board's rail card says how many problems the students solved together, so it draws them, by the same rule as "This week": a square per 10 problems (a rounder number as the total grows, so the card keeps its height), easy at the foot and hard on top, in LeetCode's colours. 43 squares of 6px with 1px gaps are exactly the 300px rail. Once the rail stacks under the list, the pile and its key fill the card's whole width like everything around them (Adarsh, 24 Dec 2026): the same 43 to a line on phones, 86 where the card is 480px or wider, so it never grows into a tower. The key under it carries the counts, so colour never works alone, and pointing at a difficulty in either picks it out. (`features/board/solved.ts`)
- **A finished bar says nothing** (Adarsh, 22 Dec 2026). At the top level there is no next level, so the profile has no level card there: the drawing of the board already shows the climb and how many are at the top (it replaced a "Top level" card that said both again). The "Next level" card below Top says "0.2 BQ to go" at the heading's right, no sentence (Adarsh: "this many info or text, people will ignore"), and the caption under the bar names both ends. Don't tell people what keeps them at a level unless the score backs it ("building most weeks" didn't: some of the top seven built in public in 10 to 13 weeks of 52).
- **The contribution snake** (Adarsh, 22 Dec 2026: "1:1" with the Platane/snk snake in his GitHub README). The Activity calendar on every profile is that animation: rounded days in GitHub's four shades, a four-part snake in ink (not snk's purple, which isn't ours, and not blue, which is "you") that glides 100ms a square, eats the lightest shade first and may walk one square outside the calendar, and a bar underneath where what it ate piles up, one run per shade. It loops, with no button. Its rounding and gliding are exceptions to the whole-cell pixel rules, for this one thing people already know. It rests off screen; under reduced motion there is no snake and the bar is simply full. Written from scratch because snk has no licence. (`calendar-snake.tsx`, `snake-path.ts`)
- **Motion settings** (22 Dec 2026). `--px-ease-out` for things that arrive, `--px-spring` (CSS `linear()`, slight overshoot) for things that slide to a new place, `--px-t` for colour, `--px-t-press` for presses. Buttons and chips press to 0.97, except one that opens a popover (it is placed from the button's edges). Focus stays the blue ring, not a tint. Pixel drawings move whole cells (`step-end`), never in between. A segmented control's thumb slides from the option you left, only on a direct switch (`slide-thumb.tsx`); chips that wrap onto lines don't slide. A number counts only when the same figure changes in place, like a filter's result (`count-to.tsx`), never on load. **A new release arrives in sight** (Adarsh, 27 Dec 2026): in an open tab, rows and podium faces slide to their new place and figures count to their new value together, once, in `--px-t-slide`; whoever goes up passes in front, someone new fades in, and a rank just changes because the slide already says so. Only what is on screen moves. No flash, tint or "updated" label. One helper watches the lists (`in-place.tsx`), so rows still carry no script; a new list joins by its selector there.
- **A contents list is not a column of the article** (Adarsh, 23 Dec 2026, after skiper-ui's side scroll navigation: "so it doesn't confuse with what is side bar and what is the main article"). On `/method` the page grid is mirrored: contents in the 300px rail on the left, the article on the right. The contents get a hairline, quiet links and a 2px ink marker beside the section being read; never the ink rule and heading that start a section, because beside an article those read as one more section. For the same reason nothing in the article stands in side-by-side sections: "BQ in 30 seconds" sits above "Five levels", whose levels run in a row. Under 981px the contents are one "On this page" row above the article that opens in place. (`components/site/contents.tsx`)
- **Questions and scoring changes** on `/method`. Questions are hairline `<details>` rows; the pixel plus folds to a minus rather than turning, because a turned pixel glyph leaves the grid. The changelog is read from `docs/SCORING.md` (first clause is the headline; a line the page can't read fails the build), with the version in Pixelify held on the left in the activity page's day columns.

## Overview

**Creative North Star: "The Open Scorecard"**

Builders of TIU is a clean product surface for one question: where do I stand, and why? Every number on it can be taken apart. A score is never a bare figure; it is drawn as the parts it is made of, in greys, with the empty track showing what is still on the table, and the profile expands the same strip into a line-by-line breakdown with the fastest way up. The system is quiet so that this explanation is the loudest thing on the page.

The ground is near-white (light by default, with a full dark theme), panels are white cards on hairline borders, and the only colour that carries meaning on its own is a single signal blue, rationed to three things: the active control, "you", and #1. Data that belongs to a platform wears that platform's colours (GitHub's contribution greens, LeetCode's easy/medium/hard), because students already read them. Everything else is ink and grey. Geist sets the words; Geist Mono sets every number, so ranks, scores and counts line up and read as data.

Density is that of a working list, not a dashboard poster: 68px rows, small labels, long boards read on phones in class. The system came from the pinned clean-product direction (Kaggle Rankings and checkgithub.fun rows), restyled from curated component registries to these tokens. Credit goes to Adarsh personally; no club identity appears anywhere.

**Key Characteristics:**
- One accent, three meanings: active control, "you", #1.
- The score strip is the signature: every score drawn as its scoring parts in greys.
- Platform data in platform colours; everything else ink and grey.
- Geist for words, Geist Mono with tabular figures for every number.
- White cards on a near-white page, hairline borders, almost no shadow.
- Light by default, with a complete dark theme.
- Server-rendered, fast on slow Android phones: CSS over data attributes, not client state.

## Colors

A greyscale product palette with one rationed blue and two borrowed platform palettes. Hex values in the frontmatter are normative; each light token has a `-dark` partner applied under `.dark`.

### Primary
- **Signal Blue** (`signal-blue`, `signal-blue-dark` in dark): the only accent. Used for the "You" badge and the text of your rank, the #1 podium photo ring and #1 score, the #1 rank on a profile, the tall middle bar of the logo mark (the #1 bar), and the keyboard focus ring. Never on a chart, a heading, a link or decoration.
- **Signal Blue Wash** (`signal-blue-wash`, `signal-blue-wash-dark`): the background of your own row on the board, and of the "This is me" button that claims it. Nothing else.

### Secondary (borrowed platform palettes, data only)
- **GitHub greens** (`gh-0` to `gh-4`, with dark variants matching GitHub's dark theme): contribution grids (row "last 5 weeks", profile calendar), the "Active this week" trend line. Buckets are quartiles of the person's own active days, like GitHub.
- **LeetCode difficulty** (`lc-easy`, `lc-medium`, `lc-hard`): fills of the easy/medium/hard bar. Their darker `-ink` partners carry the counts as text so small numbers pass contrast.

### Tertiary (movement)
- **Rise Green** (`rise-green`) and **Fall Amber** (`fall-amber`): rank movement, the change in "This week" and the "fastest way up" arrow only, always at small size and always with an arrow glyph and a screen-reader sentence, so colour never carries the meaning alone.

### Neutral
- **Ink** (`ink` / `ink-dark`): text, the first score-strip part, active range option, filter chips, the ink button.
- **Page** (`page` / `page-dark`): the page ground behind cards.
- **Card** (`card` / `card-dark`, popover `popover-dark`): every panel, the header (at 75–85% with blur), the raised active tab.
- **Quiet Surface** (`quiet-surface`): score-strip track, tab rail, table header band (60%), hover fills, the "fastest way up" box.
- **Secondary Ink** (`secondary-ink`, 6.4:1 on white): explainers, captions, idle tabs and nav.
- **Faint Ink** (`faint-ink`, 4.7:1 on white): the smallest metadata (handles, units, "of 100"). Darkest grey that still reads as faint while passing AA.
- **Hairline** (`hairline`): every border and divider.
- **Strong Rule** (`rule-strong`): link underlines, input borders, card hover border, dashed empty-state border.

### Named Rules
**The Three Meanings Rule.** Blue appears only on the active control (focus ring included), on "you", on #1, and in the claimed tick (added 23 Dec 2026). If a blue pixel can't be named as one of those, it is wrong. Active tabs and range options are marked by ink and a raised card, not by blue.

**The Borrowed Palette Rule.** A chart uses the colours of the platform its data comes from, or ink and greys. Charts never use the accent, not even for a highlight; the highlighted bar is ink.

**The Never-Alone Rule.** Colour never carries meaning by itself: movement has arrows and a sentence, levels have words and tick counts, difficulty has labels.

## Typography

**Display Font:** Geist (via `next/font`, CSS variable `--font-geist-sans`)
**Body Font:** Geist
**Number Font:** Geist Mono (`--font-geist-mono`), always with tabular figures

**Character:** a neutral, engineered sans that stays out of the way, paired with its own mono so numbers read as measured data and align in columns.

The type scale is a shifted Tailwind ramp: 11, 13, 15, 17, 19, 23, 29, 35, 47px (`text-xs` to `text-5xl`). Headings are tight (negative tracking grows with size), body is regular.

### Hierarchy
- **Display** (600, `clamp(2.25rem, 5vw, 3.5rem)`, 1.02, -0.045em): the board headline ("Where TIU ships."), max 16ch, balanced. Profile names use a smaller step (`clamp(1.75rem, 4vw, 2.5rem)`, 1.05, -0.04em); the method page `clamp(2rem, 4.5vw, 3rem)`.
- **Headline** (600, 23px, -0.03em): section heads on the method page.
- **Title** (600, 15–17px, -0.02em): panel and section titles ("Top of the GitHub board", "Activity", "Projects").
- **Body** (400, 15px; lead paragraphs 17px on larger screens): explainers capped at 58ch; method prose at 72ch, 28px leading.
- **Body small** (13px): row names (500, -0.01em), tabs, nav, filter options, "fastest way up".
- **Label** (11–12px, 500 or regular): table header band, row metadata, units under numbers. Sentence case, no tracking, no uppercase.
- **Numbers** (Geist Mono, tabular): profile score 47px/1/-0.05em; #1 podium score 44px (others 36px); stat tiles 29px/500; profile rank 29px; row score 15px/500; secondary columns 13px; movement, difficulty counts and tab counts 11–12px.

### Named Rules
**The Mono-Is-Data Rule.** Geist Mono is for numbers and nothing else: scores, ranks, counts, ratings, keyboard hints. Never for labels, headings, kickers or decoration.

**The Tabular Rule.** Every number gets tabular figures (`tabular-nums`) so columns and rolling values don't jitter.

## Layout

A single centred column, max 1200px, with 16px side padding on phones and 24px from 640px. The board page stacks: headline and explainer, three stat tiles, the podium, the board panel, then a two-up row of side panels (1fr / 1.4fr on GitHub at 1024px+). Panels are separated by a steady 16px; the podium and board open with 24–32px.

The board is a CSS grid shared by the column header band and every row, so columns line up without a table. Columns appear by breakpoint: phones show rank (28px), person, score; from 640px, level and a 176px score column join; from 1024px, "what carries it", two numeric columns and the activity grid. On phones the score strip drops to a full-width second line aligned under the name. Rows are at least 68px tall with 24px link targets.

The profile uses the same container: header card (photo, name, links, actions, rank tiles in a divided strip), then a two-up grid of score panels at 1024px+, the full-width activity calendar (last 26 weeks on phones, a year from 640px), then projects. Breakpoints are Tailwind's defaults: 640, 768, 1024px.

### Named Rules
**The Server-Rendered Board Rule.** Board rows are server components. Filtering, the movement range and the "you" highlight act through CSS over data attributes on each row (`data-level`, `data-year`, `data-dept`, `data-mv`, `data-id`), with selectors injected as a `<style>` element; no per-row JavaScript hydrates.

**The First Fifty Rule.** Only the first 50 rows ship as HTML. The rest of a board loads as one static JSON file, only when someone filters or taps "Show all".

**The Draw-Once Rule.** Grids are drawn as one SVG `<path>` per colour (five paths for a whole contribution calendar or row grid), with a same-colour 2px round-joined stroke rounding each cell. Never one element per cell.

**The Sprite Rule.** Icons repeated on every row (GitHub, LeetCode, LinkedIn) are defined once in an SVG sprite at the top of the body and referenced with `<use>`.

**The Earned Client Rule.** A component that only draws (charts, tiles, grids, strips) is a server component. Client code is reserved for real interaction, and anything heavy (search dialog, rank chart) loads on first use. There is no global motion provider; the few animated pieces read `prefers-reduced-motion` themselves.

## Elevation & Depth

Flat by default. Depth comes from tone (white cards on a near-white page, quiet-surface rails and wells) and hairline borders that thin to 0.5px on 2x screens. Shadows are reserved for things that float above the page or need to read as physically raised.

### Shadow Vocabulary
- **Raised tab** (`box-shadow: 0 1px 2px rgba(0,0,0,0.06), 0 0 0 1px var(--border)`): the active board tab sitting in its grey rail.
- **Popover** (Tailwind `shadow-lg`): the native filter popover.

### Named Rules
**The Float-Only Shadow Rule.** A shadow means the element sits above the page (popover, pinned bar) or is the selected segment of a control. Cards, rows and tiles never carry one; hover is a border shift to `rule-strong` or a quiet fill.

## Shapes

Softly rounded, from a 12px base radius. Cards use the largest step (21.6px), tab rails and popovers 16.8px, tab pills, small badges 9.6px; buttons, fields and the search trigger are square plates. Anything that is a quantity or a removable token is a full pill: score strips, the difficulty bar, the level split bar, filter chips, avatars (circles with a 1px 5% ring).

Bars are built from segments separated by 1px (score strip, difficulty) or 3px (level split) gaps of track colour, never from outlines. Level badges carry a 14px hexagon emblem from the podium medal's family that fills up level by level: an outline, an outline with a dot, an inner hexagon, solid ink, and gold with a star for Top (after Kaggle's tier glyphs: one shape gaining detail). Borders are hairlines throughout; the one dashed border marks an empty state ("No LeetCode linked").

## Components

### Buttons
- **Shape:** square, 44px tall with its outline (52px for the one thing a screen asks for).
- **Outline (default action):** the header's plate: white, square, 44px with the stepped 2px ink outline, 15px medium; hover fills quiet surface, a press moves it down 1px. Used for "Show all", "Clear filters", Share.
- **Ink:** solid ink with white text, for a page's main action.
- **You ("This is me"):** the board's blue, because pressing it is what turns your row blue: wash with deep blue text while it is an offer, solid blue with a tick once picked. Share beside it stays outline, so the pair has one lead. Both use the 18px pixel glyphs, which hop on hover, never an outline icon set.
- **Icon (theme toggle):** 36px square, 12px radius, secondary ink, quiet fill on hover.
- **Focus:** 2px signal-blue outline, 2px offset, everywhere.

### Chips
- **Filter chips:** ink pill, white 12px medium text, close icon; one per active filter, tap to remove.
- **Level badge:** a tinted grey label (ink at 12%, 7%, 5%, 3.5% by level, top level semibold) with the colour level emblem (16px, 32px on the big profile badge) and the level word. The word always carries the meaning, except after a person's name, where the emblem stands alone with the word as its label (see Claimed profiles).
- **Column icons:** the activity and number columns carry their icon once, in the sticky header before the label (Adarsh, 22 Dec 2026), never on every row: the profile's score-part drawing for the same thing, in colour at 12px (the green calendar for the last 7 days, folder for projects, merge for outside PRs, tick for solved, bars for rating). BQ has none: it is the sum of all the parts, and the only plain label marks it as the result. Row numbers stay plain.

### Cards / Containers
- **Corner Style:** 21.6px.
- **Background:** card on page.
- **Shadow Strategy:** none (see Elevation).
- **Border:** hairline; podium cards shift to strong rule on hover.
- **Internal Padding:** 20px, 24px from 640px; the profile header 32px.

### Inputs / Fields
- **Search trigger ("Find a student"):** one search entry, in the header, the last item of the nav. It is a name plate like the podium's: white at every hour, square, a 2px ink outline with stepped corners (white on a dark sky) and the pixel search glyph; `/` still opens it, and the tooltip says so. The phone menu button is its square twin. The board's toolbar uses the same plate. It is the whole bar or the icon alone, never part of its label (Adarsh, 22 Dec 2026, on "Find" beside the glyph: "either have full search bar or just an icon", after Superteam Earn); since 24 Dec 2026 it is the icon at every width, signed in or out, because a bar that grew on signing in moved the header around. The account button beside it is white at every hour too, so its text and icon stay ink on a dark sky. There is no second search box in the hero (removed 22 Dec 2026: two boxes that opened the same thing, one of them narrower than the headline above it).
- **Search palette (Spotlight, 22 Dec 2026):** after react.dev/DocSearch and shadcn. 600px wide, anchored 12vh from the top so results grow downward and never jump; a 58px borderless input row (pixel glyph, 17px text, `esc` hint), a hairline, the list, a hairline footer of key hints (hidden on touch). No open or close animation: it is opened by key, often. Rows: 32px avatar, name, `@handle · year · level`, then GitHub/LeetCode ranks and BQ in mono. The selected row is a wash fill inside the list's padding (nothing bleeds). Matches are shown with one cue per line: a 1px underline in the name, ink and weight in the handle, never colour (blue is for "you"). The count reads "N of 307" while typing. Before typing: You (if picked), Recent (last 4 opened, this browser only), then everyone by GitHub rank. Phone: a full-screen sheet from the top with Cancel, so results sit above the keyboard. It draws 40 people and adds more well before they come into view (28 Dec 2026), with empty room as tall as the rest, so the scrollbar is right and a key takes about as long with 3,000 people as with 600. There is no button for more, unlike the boards: people type to find someone, no footer waits below, and the heading always says how many there are. Each Recent row can be forgotten with an × that takes the ranks' place (Gmail-style swap, so Recent stays aligned with the rows below): on hover or keyboard focus with a pointer, always on touch. It is a real button (Tab reaches it, Enter removes, never opens the profile), and focus returns to the field after.
- **Filter popover:** native `popover`, 240px, 16.8px radius, checkboxes tinted ink, 36px option rows with quiet hover.
- **Range toggle:** a hairline-bordered segmented radio group; the checked option is ink with white text.

### Navigation
- **Header** (22 Dec 2026, after pixelarticons: a confident brand, plain words, one solid object): not sticky, 75px (64px on phones), transparent over the river. The logo is 36px (3px cells; 24px where space is short, never a size that splits cells) with a 21px name. Links are plain words, never pills: the page you're on stands on a 3px ledge that continues the logo's own baseline, foot on foot; hovering lays a fainter ledge in steps. The last link ends on the main column's right edge; search and the account control fill the 300px rail. **Every control in the rail is one box** (Adarsh, 24 Dec 2026: "the header items size are inconsistent"): search, the star, Connect GitHub, your photo and the phone menu are all 44px with the same 2px stepped outline, at every width. Over 900px the account control stretches (Connect GitHub, or who you are once connected) and the star is as wide as its word; the rest are squares. A new control joins that rule in `pixel.css`; it never brings its own size, radius or border.
- **Board tabs:** a grey rail of links; the current board is solid ink with white text and mark, idle tabs are secondary ink with a grey mark. Counts sit beside labels in 12px mono. Each board is its own page.
- **Footer:** see "The wall" in the current system. No club marks.

### Score Strip (signature)
Every score is drawn as its scoring parts out of 100: a pill track in quiet surface, with one segment per part whose width is its points, separated by 1px gaps. Parts step from dark to light in the order the published method lists them (ink at 100, 75, 55, 40, 30, 22, 16%); the empty track is what is still available. Heights: 6px in board rows and the podium, 4px on the phone second line, 10px on the profile. On the profile it expands into a list keyed by the same greys (points / max in mono) and a "Fastest way up" box. It always carries an accessible sentence of its parts. It never takes the accent or a platform colour.

### Board Row
A full-row link (the name's pseudo-element covers the row; the outline rings the whole row on focus). Rank in 15px mono with movement beneath; 40px avatar; name, handle and sprite icons; level badge; score with "what carries it" beside it (no strip on rows or the podium: a stacked bar without labels read as decoration; the labelled breakdown lives on the profile); then two mono stats with faint units and the GitHub greens grid or the LeetCode difficulty bar. Your row gets the blue wash, a blue rank and a blue "You" badge.

### "You" chip
Where you are on the board (Adarsh, 22 Dec 2026): a chip beside Filter, in the filter's own box, with your photo, the blue "You" tag from your row and your rank in mono. Pressing it brings your row to the middle of the screen and focuses it: a glide when the row is near, a cut when it is far, and past the first 50 it draws the rest of the board first. When a filter hides your row it is a link to your profile instead. It sits left of Filter on wide screens and at the far end of the line on phones, so arriving late moves nothing. **It replaced a bar pinned to the foot of the screen**, which always covered a row and repeated the one already marked in blue: your rank doesn't change while you scroll, so it needs a place, not a permanent overlay. Don't float personal status over the list. **It never says how far behind you are** (Adarsh, 22 Dec 2026), nor "Top 82%": the board gets screenshotted, so it only carries what a student would be glad to share; the gap and the next step live on the profile.

### Podium (in the hero scene)
Top three placed 2-1-3 on three columns at the content column's right, standing on the first step of the ghat, read in rank order (markup 1, 2, 3). Each is a notched ink-framed photo (72px, the same for all three: the plinths alone show the order; Adarsh, 22 Dec 2026), one plate with the name and the BQ on an ink chip inside a single 2px ink outline (on phones the BQ sits under the name, unit and number on one line and one baseline, the number leading; stacked, they read as two stray scraps; Adarsh, 24 Dec 2026), and a plinth drawn into the scene (`components/pixel/podium-art.ts`, Adarsh, 22 Dec 2026: "bricks like the builder icon, so it looks natural with the scene"). The plinth is Kolkata's own building material: brick in the builder emblem's clay (`#E8896A` lit, `#C9573A` face, `#9C3F27` shade, `#5A2416` edge), running bond with one-cell lime mortar and the darkest tone where joints meet, under a lime-plaster (chunam) coping a cell proud of the wall, on a sandstone footing in the ghat's own colours. The place is a gold, silver or bronze plaque set in the brick with the number cut into it, so the three differ by more than height (23, 16 and 13 cells, #1 at 27 on phones; #1's photo is always the highest, even when a name beside it takes two lines; Adarsh, 22 Dec 2026). A short shadow falls on the tread to the right. After dark (the night keyframe, so it fades in as night falls) the numbers light up in their medal's colour, warm gold, cool white and amber, against a darker plate like a backlit sign, with a soft radial haze of the same colour around each plaque, painted into the night keyframe (`drawPlinths`, through the host's `glow`: screen on brick, haze over clear space), so the haze and the numbers fade in together with the scene's light; at dusk they stay cut. Light is a smooth haze, never a ring of dithered pixels: dotted rings around a small plate read as pins on a chip (Adarsh, 22 Dec 2026).
How to choose for anything placed in the scene: draw it into the scene on its grid (one cell = `--sky-px`), never as a CSS box over it, because a second pixel size or a black UI outline is what makes an object look pasted on. Give it the scene's light (top left), edges in its own darkest tone, colours that shift with the time of day (`BRICK` per keyframe, medals dimmed by `light`, so they relight with the crossfade), and let it touch the scene (footing, shadow). The DOM keeps only a sized placeholder (`.blk`, `--cells`) so layout and drawing agree; it shows as plain brick until the scene paints.

### Stat Tile
After Pixel UI's stat tile, server-rendered: semibold secondary label, 29px mono number, optional trend line with a soft area fill in the data's platform colour, caption. On phones the three collapse into one divided row of numbers.

### Claimed profiles
After Vercel's sign-in and account settings and GitHub's own consent screen (Doop canvas `5fjtHjpabR`, page "F · Claim your profile").
- **Claimed tick (Adarsh, 23 Dec 2026: "a blue tick type thing we have on X"):** a signal-blue seal with eight lobes and a white tick, straight after the name: 16px in rows, 32px in the profile heading (24px under 900px), 48px on the welcome's photo. It is drawn like the emblems (Adarsh, 24 Dec 2026: the first one, smooth vector circles, looked out of place beside the pixel icons): the 16-cell grid, a dark blue edge, light from the top left (`design/emblems/tick.py`). Its notched edge keeps it apart from the round teal "solved" badge; a plain round version was turned down for that. It means the owner signed in with GitHub, never anything about score. Its title says so. Replaces the ink "Claimed" label. The crown's light crosses it in a loop (Adarsh, 24 Dec 2026): over the blue only, so the white tick never fades, and timed to end as the crown's begins, so a Top person's name catches one light from left to right. It stays still in search and on the students page, which list hundreds.
- **After a name (Adarsh, 23 Dec 2026):** name, claimed tick, level emblem, in that order, wherever a person's level is shown in a row: search, activity, an event's page and "around you" on a profile (`components/site/name-marks.tsx`). The level isn't also written under the name; the emblem carries the word as its label and tooltip. In search the emblems stay still, because the list holds everyone. Board rows show no emblem: the dividers already say the level.
- **Resting (23 Dec 2026):** people with no rank. Only under "Everyone": a dash for the rank, a grey "Resting" tag after the name, a greyscale photo and quieter ink. Never red, never "inactive".
- **Connect GitHub (Adarsh, 23 Dec 2026):** signed out, the header's rail holds one action. Two labels don't fit it and "that search bar which gets shrink isn't visually good looking", so search is its icon, as on phones, and Connect GitHub takes the rest, edge to edge: the search plate's twin in ink, with GitHub's mark in white. Never show a field too narrow for its own label.
- **The account control, signed in (Adarsh, 24 Dec 2026: "keep the connect github button space consistent"):** connecting changes what is in the box, never the box, so nothing in the header moves. The photo fills the plate's start, the first name sits over the @username, and a pixel chevron ends it. It opens a panel that is the same plate let down under it (same outline and right edge; no radius, no shadow): the whole name and @username, then View profile, Manage profile and Log out (Adarsh, 24 Dec 2026: "so people can quickly see there profile"; it waits until the person has a page). At 960px and under the plate is the photo alone. Before the page's code runs, someone signed in sees an empty plate, never "Connect GitHub" turning into them. It says "Log out" everywhere, not "Sign out". Search stays its icon, signed in or out.
- **The welcome (Adarsh, 23 Dec 2026: "they should feel honoured and celebrated"):** the first version, a small plinth on a white page over a row of three icons with captions, was turned down ("visually this looks so bad"). The page is now the board's own river with one podium, and it is theirs: the photo at twice the podium's size, the cat up beside it, and their builder number on a gold plaque cut into the brick by the scene itself (`Plinth.mark`), so it lights up after dark. This is the one other page the scene may open, because it is the podium. What they earned is shown on them (the tick on the photo, the number in the brick), never listed in captions. The order follows Next.js Conf's numbered ticket and Duolingo's build-up, reveal, share: the river is there, the photo falls grey, and colour, tick, cat and confetti all belong to the moment it lands. It is the only confetti on the site. The number is the honour because it is true and the same for a newcomer as for #1; the page never shows a rank and never claims a score or level went up. The scene has no white under it (Adarsh, 23 Dec 2026: "why we have this white gap?"): like the run, the river ends in the long stone ledge, which lies on the footer's wall, and the podium stands straight on it, as the cat does in the run (Adarsh, 24 Dec 2026; the ghat's steps there were a second floor on top of the first), so sky, river, podium and footer are one picture. The wall darkens with the scene's night, and on a tall screen the wall takes up the spare height with the credit at its foot. A drawn river that touches the footer always ends this way (`data-ledge` on the scene); the mist into white is only for a scene with page below it.
- **Consent page:** one 440px column on the page ground: who is being claimed, a two-part card (what claiming unlocks / what GitHub shares, the second on a quiet band), the 18+ checkbox, one ink 40px button. The browser validates the checkbox; the button is never greyed.
- **Settings (`/me`, Adarsh, 24 Dec 2026):** two versions were turned down: boxed cards ("home page and profile page are different than this pages"), then plain rows with the owner's name, number and date in a grey line ("can be shown more nicely visually"). What works:
  - **No identity block and no menu.** A builder card (their photo on the podium's brick with their number) and a contents list stood in a left rail; Adarsh had both removed the same day. The header's account control already says who is signed in, and four sections don't need a list.
  - **What a section is on the left, its settings on the right:** the rail's 300px holds the heading and its sentence, the main column its tiles, one ink rule over both. Under 981px they stack.
  - **One tile for every setting**: a 44px white square with a colour pixel mark, the name with a tag for how it stands, one line of detail, and one control at the right. Icons, names and controls share three edges down the whole page. A group is tiles 2px apart on the wash, with the plates' stepped corners. Give a new setting a tile, never its own layout.
  - **Tags** (`px-pill`): green with a square dot for on or proven, grey for not yet.
  - **A pick saves itself** (Adarsh, 24 Dec 2026). Lists have no Save button: choosing is saving, and a notice says so with Undo. Something typed keeps its Save, because half a link isn't an answer, and says "Not saved yet". What went wrong with a field takes the place of that tile's detail line; a pick that failed goes back to what is kept.
- **Notices** (`components/site/notice.tsx`; Adarsh: "like how shadcn alerts give, but visually our design"): the header's plate (white, square, stepped 2px ink outline) at the foot of the window, opening with a green cell and a pixel tick, or a red one and an alert. A title that says what happened, one line on what it means, and at most one action. Sonner does the placing, stacking, swiping and reading out. One notice per thing: the next about it takes its place.
- **Fields:** the header's plate: 44px with its stepped ink outline, 15px medium text (16px on touch, because iPhones zoom the page on anything smaller), red outline when wrong, a pixel chevron on lists. Checkboxes are the filter's pixel box, 20px. Classes: `px-inp`, `px-sel`, `px-box`, `px-lab`, `px-msg`.
- **Dialogs:** a plate with the page's own buttons and a 24px display title, no tinted footer band.
- **A profile's photo opens large** (Adarsh, 24 Dec 2026). The same plate, with the photo to its edges and the name and a close button in a bar under it, so nothing sits on the photo. Up to 440px, because the source gives 460. The cue is an ink edge inside the photo on hover. People without a photo have nothing to open, so theirs isn't a button.
- **Destructive actions:** red text and border only, and unclaim is hold-to-confirm (1.2 s fill) so a stray tap can't do it.

## Do's and Don'ts

### Do:
- **Do** keep signal blue (#2F5BEA light, #5B82FF dark) to the active control, "you", #1 and the claimed tick only.
- **Do** draw every score as its scoring parts in greys with the score strip, at 6px in rows, 4px on phones and 10px on the profile.
- **Do** colour GitHub data in GitHub's greens and LeetCode difficulty in LeetCode's easy/medium/hard, and everything else in ink and greys.
- **Do** set every number in Geist Mono with tabular figures, and every word in Geist.
- **Do** ship light by default and keep every token's dark partner in step.
- **Do** credit Adarsh Gupta personally in the footer and on the method page.
- **Do** pair every colour signal with a word, arrow, tick count or screen-reader sentence.
- **Do** server-render board rows and filter them with CSS over data attributes; ship only the first 50 rows as HTML.
- **Do** draw grids as one SVG path per colour and take repeated row icons from the SVG sprite.
- **Do** keep shadows to the raised tab and popovers.

### Don't:
- **Don't** use the accent in any chart, including a highlight or a rank-over-time line; the highlighted bar is ink.
- **Don't** mark active tabs or toggles in blue; they are ink or a raised white pill.
- **Don't** use Geist Mono for labels, headings or kickers.
- **Don't** add any club branding.
- **Don't** use textured styles: dither, ASCII art, foil, or editorial serifs.
- **Don't** render one DOM element per grid cell, or hydrate per-row JavaScript on the board.
- **Don't** add a global motion provider or an animation library for list or tab transitions.
- **Don't** put shadows on cards, rows or tiles.
