# 0011. Client data, shared state and freshness

Date: 23 Dec 2026. Status: accepted.

## Context

The site is files on a CDN (0001, 0003), published daily and within the hour of a claim. Data came from hand-written promise caches and event listeners. A tab left open, or restored with Back, could show an older publish beside a newer one, and board rows were cached for an hour while the pages around them were not.

## Decision

| Kind of state | Where it lives |
|---|---|
| Data from the server or from built files | TanStack Query (`web/src/lib/query.ts`) |
| State shared by distant components: "you", recent searches, search open, a newer publish is live | Zustand (`web/src/lib/store.ts`) |
| Filters | The URL (`nuqs`), so views can be shared |
| One component's own state | `useState` |

- **Built files must agree with the page, not merely be new.** Rows and the search list don't refetch by themselves, because rows from a newer publish would disagree with the HTML around them. `/rows/*` is checked on every load, like the pages.
- **A newer publish replaces everything together.** Every page carries its data version, and `components/site/freshness.tsx` compares it with `/version.json` on return to the tab, and every 5 minutes while visible. On return it reloads if nothing would be lost; otherwise the next link is a full load.
- **One person is asked for by id, not looked up in a list of everyone** (28 Dec 2026). The header, `/me/`, `/welcome/` and your own chip on the board ask `/api/person?id=…`, about 200 bytes. The Worker reads it from the `claim-index.json` every release already uploads, so nothing is drawn, stored or put out of date per person. If your row is on the page, the board reads it there. A "This is me" pick stays on the device: further down than the page's rows, it still fetches everyone.
- **Stale-while-revalidate where old data is harmless:** the owner's settings, what the site lists about them, and photos (`stale-while-revalidate` header).
- **No Redis.** Nothing is computed per request. Revisit if a slow query or outside API is ever hit at request time.

## Consequences

- One more small request from tabs open longer than a minute.
- A new store or fetch belongs in those two files, not in a component.
