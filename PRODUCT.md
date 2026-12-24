# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack
Delegated (Adarsh, 18 Dec 2026: "decide all the needed frameworks and libs"). Next.js 16 static export, Tailwind v4, shadcn registries, Motion, Recharts, nuqs, built with Bun from a daily JSON snapshot. Reasons in docs/adr/0001, 0003, 0004, 0005. Hosting: Cloudflare Pages project `builders-of-tiu`, live at https://buildersof.tech since 18 Dec 2026 (Adarsh: "make this live"). The planned home is buildersof.tech (domain to be bought); `BASE_PATH=/tiu` will serve it at buildersof.tech/tiu when other colleges join.

## Users
- **Primary:** students at Techno India University, Kolkata, mostly on phones, who want to see where they stand on GitHub and LeetCode, find themselves, compare with friends, and share their card. Many are first and second years who are new to both platforms.
- **Secondary:** club leads (Takshila, GDG TIU) choosing members and organisers judging events, looking for real builders instead of interview impressions.
- **Later:** recruiters looking at TIU, and other Kolkata colleges.

## Product Purpose
Show who is actually building and solving at TIU, and make every rank explainable. Success: 150+ verified TIU profiles at launch, refreshed daily; a large share of visits arriving through shared links; no rank anyone challenges that the published method can't explain.

## Positioning
The only board scoped to one college that ranks GitHub on what counts (merged PRs into other people's repos, sustained projects, shipping) rather than raw counts, keeps GitHub and LeetCode as separate boards, publishes every filter and weight, and links identities across platforms with recorded evidence. Codolio and CodEyes are self-signup and LeetCode-heavy; checkgithub.fun and committers.top count raw contributions with no college view.

## Operating Context
- Discovered by word of mouth in WhatsApp groups and on LinkedIn, at both Takshila and GDG TIU; links get opened on phones in class and hostels on patchy Wi-Fi.
- People arrive at a profile or a share card first, then the board.
- Everyone is listed by default from public data. There is no opt-out on the site and no mention of one (Adarsh, 24 Dec 2026); Adarsh handles requests in person, through a suppress list.
- Data refreshes four times a day; nothing is live.

## Capabilities and Constraints
- Boards: GitHub and LeetCode. Everyone who built in at least 3 of the last 12 weeks is ranked, graduates included; the rest are "resting", shown under "Everyone" (23 Dec 2026, ADR 0010). No combined rank.
- Filters: year, department, level; Active or Everyone. Movement arrows compare with 7 days ago.
- Profile page per person, "find yourself" search, methodology page, Wrapped share card.
- Links shown: GitHub, LeetCode, LinkedIn only. Never X or Instagram.
- Photos: GitHub avatar, else LeetCode avatar, else a generated gradient. LinkedIn photos are not used (no API, terms forbid scraping).
- No ads, and no tracking of individuals. Visits are counted without cookies: totals per page in our own database, plus PostHog in cookieless mode (23 Dec 2026, THREAT-MODEL 3e).
- Undecided: the two panels below the board, whether Wrapped joins v1.

## Brand Commitments
- Name: **Builders of TIU** (Adarsh, 18 Dec 2026), at buildersof.tech, with no subdomain for now (24 Dec 2026); "proof of what you built" is a usable tagline.
- Credit goes to Adarsh personally, not to a club: he is in both GDG TIU and Takshila and wants it shared at both (18 Dec 2026). No Takshila or GDG branding.
- Clean, light by default. Blue marks only the one thing that matters on a screen (active control, you, #1), plus the tick after a claimed name (Adarsh, 23 Dec 2026); charts use the platform's own colours and greys (18 Dec 2026).

## Evidence on Hand
- Real data: `data/public/snapshot.json` (219 TIU profiles, 21 with LeetCode, from the 17 Dec run). Private evidence and caches in `data/private/` must never reach the site.
- Design references: `design/COMPONENTS.md`, `design/refs/`, Doop canvas 5fjtHjpabR page "E · Clean v2".
- No testimonials, usage numbers or endorsements exist. Don't invent any.

## Product Principles
1. Every number explains itself: show what it's made of and how to move it.
2. Fair before flashy: anti-gaming filters are published, and the design never rewards raw volume.
3. Find yourself fast: your own rank and next step are one tap from anywhere.
4. Made to be shared: profiles and Wrapped cards look good as links and screenshots.
5. Respect the people listed: only public data, only high-confidence links, no shaming language for low ranks.

## Accessibility & Inclusion
WCAG 2.2 AA. Works with keyboard only, respects reduced motion, readable on small Android phones over slow connections. Colour never carries meaning alone (movement has arrows, levels have labels).
