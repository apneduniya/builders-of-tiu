// The three figures over the Activity calendar and their drawings (pure, tested).

const DAY = 86_400_000;

/** The longest run of days with a contribution, the first one if two tie. `at` is its index in `days`. */
export function longestRun(days: number[]): { at: number; n: number } {
  let best = { at: 0, n: 0 };
  let n = 0;
  days.forEach((d, i) => {
    n = d > 0 ? n + 1 : 0;
    if (n > best.n) best = { at: i - n + 1, n };
  });
  return best;
}

/** "3 Feb – 14 Mar", or one date for a single day. `start` is the ISO date of day 0. */
export function runDates(start: string, at: number, n: number): string {
  const day = (i: number) =>
    new Date(Date.parse(`${start}T00:00:00Z`) + i * DAY).toLocaleDateString(
      "en-GB",
      { day: "numeric", month: "short", timeZone: "UTC" },
    );
  return n > 1 ? `${day(at)} – ${day(at + n - 1)}` : day(at);
}

/** Bar heights in whole pixels. A week with anything in it is at least 2px, an empty one is 0. */
export function barHeights(weekly: number[], height: number): number[] {
  const top = Math.max(...weekly, 1);
  return weekly.map((w) =>
    w > 0 ? Math.max(2, Math.round((w / top) * height)) : 0,
  );
}
