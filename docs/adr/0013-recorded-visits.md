# 0013. Recorded visits, and an email with a claim

Date: 24 Dec 2026. Status: accepted (Adarsh). Replaces the cookieless setup in THREAT-MODEL 3e.

## Context
The site had just launched. PostHog's cookieless mode counted visits, but a browser was new every day, and it can't record a visit, so we couldn't see where people got stuck.

## Decision
- **Every visit is recorded**: pages, clicks, scroll depth, heatmaps, clicks that do nothing, and a replay. Inputs are masked.
- **No popup, but it is said.** A line in the footer of every page. The browser is remembered in its own storage; there is no cookie.
- **Named after connecting.** A signed-in visit carries the GitHub name, and what that browser did before is joined to it. The claim and join pages say so first. Signing out starts a new, nameless visitor.
- **Email.** Connecting GitHub asks for `user:email`. The verified primary address is kept on the claim and nowhere else: not on the site, not in PostHog. Refusing it doesn't stop a claim.

- **College.** The join form has a college field, filled in with Techno India University. For now someone who changes it is listed like anyone else (Adarsh, 24 Dec 2026: there are few of them); their college is kept but not shown, and their own page, badge and structured data don't say TIU, because it wouldn't be true. TIU students still tick that they study there, because a filled-in field nobody touched isn't their word. Look at this again when there are more than a handful.

## Considered
- **Emails in PostHog too:** a second copy that unclaiming wouldn't delete. The GitHub name links the two.
- **Emails of earlier claimers:** they were told we don't take it, so we don't.

## Changed 25 Dec 2026: the recorder waits for a touch
Starting everything 1.5 s after load froze a mid-range phone for up to two seconds, because the recorder first copies the whole page. PostHog now starts when the browser is idle, so pages and clicks count as before. The recorder starts at the first pause after someone scrolls, taps, types or moves the mouse, or by itself after about 6 s (`lib/quiet.ts`). The only visits without a replay are shorter than that with nobody touching the page: a still picture.

## Changed 29 Dec 2026: the long list isn't in the replay
The recorder copies everything that is added to a page. *Show all* on the board adds hundreds of rows, about 21,000 pieces, and copying them made that press up to four times as slow on a phone. The rows after the first 50 are now an empty box in the replay (`blockSelector` in `components/site/analytics.tsx`). Everything else is recorded as before, and clicks on those rows still count.

## Changed 27 Dec 2026: errors and speed
We heard about slow and broken pages only from people who wrote to us. Two things more are sent, through the same address and with the same visit:
- **JavaScript errors** nobody caught: the message and where in our code. Up to five from before PostHog runs are kept and sent once it does. Queries and email addresses are taken out first (`lib/analytics.ts`). What is only printed to the console isn't sent.
- **Web vitals**: how long until the page showed (FCP, LCP), how fast it answered a tap (INP) and how much it jumped (CLS). The browser remembers them, so PostHog can still start late and never be why a page is slow.

Not chosen: turning these on in PostHog's settings. What is collected is decided here, in the code, where it can be read.
