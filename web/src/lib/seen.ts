// "New since your last visit": which feed events this browser has already been shown. Kept in localStorage and never
// sent anywhere. It compares events, not dates: an event is dated when the work happened, so a PR merged yesterday can
// reach the site today and is new to everyone.

/** An event's name in the list. A day's merged PRs are one event that can grow, and growing makes it new again. */
export const feedKey = (e: { id: string; count: number }) =>
  e.count > 1 ? `${e.id}.${e.count}` : e.id;

export const SEEN = "standings:feed";
/** Coming back to the feed within this long is the same visit, so a reload keeps the marks. */
export const VISIT_MS = 30 * 60_000;

/**
 * Opens the feed: returns what is new to this browser and remembers all of it as seen. Called again in the same visit
 * it returns the same marks. A first visit has nothing new.
 * It also runs as text before the page paints (openEarly), so it must not use anything from outside itself.
 */
export function openFeed(
  keys: string[],
  storageKey: string,
  visit: number,
  now: number,
): string[] {
  try {
    const raw = localStorage.getItem(storageKey);
    const was = raw ? JSON.parse(raw) : null;
    const known = was && Array.isArray(was.seen);
    const same = known && Array.isArray(was.fresh) && now - was.at < visit;
    const fresh = known
      ? keys.filter(
          (k) => !was.seen.includes(k) || (same && was.fresh.includes(k)),
        )
      : [];
    localStorage.setItem(
      storageKey,
      JSON.stringify({ seen: keys, fresh, at: now }),
    );
    return fresh;
  } catch {
    try {
      localStorage.removeItem(storageKey); // unreadable: start again next time
    } catch {}
    return []; // or storage is blocked: nothing can be called new
  }
}

/** How many events are waiting on the feed. The first page anyone opens starts the count, from zero. */
export function unseen(keys: string[]): number {
  try {
    const raw = localStorage.getItem(SEEN);
    const was = raw ? JSON.parse(raw) : null;
    if (was && Array.isArray(was.seen))
      return keys.filter((k) => !was.seen.includes(k)).length;
    localStorage.setItem(
      SEEN,
      JSON.stringify({ seen: keys, fresh: [], at: 0 }),
    );
  } catch {}
  return 0;
}

/** Marks the rows on the page. Also runs as text, like openFeed. */
export function markRows(fresh: string[]) {
  for (const li of document.querySelectorAll("#feed-list [data-key]"))
    li.toggleAttribute(
      "data-new",
      fresh.includes(li.getAttribute("data-key") ?? ""),
    );
  const chip = document.querySelector<HTMLElement>(".px-fd-chips [data-fresh]");
  const n = chip?.querySelector(".px-fd-n");
  if (chip && n) {
    chip.hidden = !fresh.length;
    n.textContent = String(fresh.length);
  }
}

/** Every event on the page, in order. */
export const keysOnPage = () =>
  [...document.querySelectorAll("#feed-list [data-key]")].map(
    (li) => li.getAttribute("data-key") ?? "",
  );

/**
 * The marks before first paint, so nothing appears a moment later and moves the list. Two steps, because a browser may
 * paint the choices while the list is still arriving: `choices` goes right after them, `rows` after the list.
 */
export const openEarly = {
  choices: (keys: string[]) =>
    `window.btFeed=function(){(${markRows})((${openFeed})(${JSON.stringify(keys)},${JSON.stringify(SEEN)},${VISIT_MS},Date.now()))};btFeed()`,
  rows: "btFeed()",
};
