// The feed on /activity comes in steps: the first is HTML, the rest is drawn as people ask for it
// (features/activity/feed-more.tsx). Steps count updates, not days: one day can hold as many as a month.

const STEP = 40;
/** nobody is asked to press for so few */
const SPARE = 10;

/** How many of `total` updates are on the page after this many steps. */
export const upTo = (total: number, steps: number) => {
  const n = STEP * Math.max(1, steps);
  return total - n <= SPARE ? total : n;
};

/** Days in the order they come, each with its updates. */
export function byDay<T extends { date: string }>(items: T[]) {
  const days: { date: string; items: T[] }[] = [];
  for (const e of items) {
    const day = days.at(-1);
    if (day?.date === e.date) day.items.push(e);
    else days.push({ date: e.date, items: [e] });
  }
  return days;
}

/**
 * Where the rest of the list begins: after the last update the page already has. Found by its key, not its place: while
 * a new release comes in, the page can be an update ahead of the list. When that update itself changed, by its place.
 */
export const restFrom = (keys: string[], last: string) => {
  const i = keys.indexOf(last);
  return i < 0 ? upTo(keys.length, 1) : i + 1;
};
