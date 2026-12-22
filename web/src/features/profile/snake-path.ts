// The route of the contribution snake. It behaves like Platane/snk (the snake in GitHub READMEs), written from scratch
// for this site: snk publishes no licence, so none of its code is used here.

export type Point = { x: number; y: number };
/** The snake's length in squares, head included. */
export const SNAKE = 4;
const ROWS = 7;

/**
 * GitHub's four shades, from the counts (the snapshot keeps no shades). GitHub cuts the best day into quarters after
 * leaving out up to three outliers; its cutoff isn't published, and 3 deviations agrees with it on 95% of days in a
 * sample of 33 students (22 Dec 2026).
 */
export function shades(days: (number | null)[]): number[] {
  const top = days.filter((n): n is number => !!n).sort((a, b) => b - a);
  for (let cut = 0; cut < 3 && top.length > 1; cut++) {
    const mean = top.reduce((a, b) => a + b, 0) / top.length;
    const dev = Math.sqrt(
      top.reduce((a, b) => a + (b - mean) ** 2, 0) / top.length,
    );
    if (!dev || top[0] - mean <= 3 * dev) break;
    top.shift();
  }
  return days.map((n) => (n ? Math.min(4, Math.ceil((n / top[0]) * 4)) : 0));
}

/**
 * Every square the head passes, one step each, from the starting pose back to the starting pose, so it loops. The first
 * SNAKE points are the snake lying above the first week, tail first. It eats the lightest shade first, then the next: it
 * never crosses a darker day than the shade it is on, may walk one square outside the calendar, and doesn't go in
 * anywhere it can't get out of. Days it had to leave behind come first in the next shade.
 * `grid` is numbered down each week, `ROWS` a week, 0 for an empty day.
 */
export function snakeRoute(grid: number[]): Point[] {
  const cols = Math.ceil(grid.length / ROWS);
  // the calendar with a one-square walk around it
  const H = ROWS + 2;
  const id = (x: number, y: number) => (x + 1) * H + y + 1;
  const size = (cols + 2) * H;
  const cell = new Uint8Array(size);
  grid.forEach((v, i) => {
    cell[id(Math.floor(i / ROWS), i % ROWS)] = v;
  });
  const outside = (at: number) =>
    at < H || at >= size - H || at % H === 0 || at % H === H - 1;
  const near = (at: number) => [
    ...(at + H < size ? [at + H] : []),
    ...(at % H ? [at - 1] : []),
    ...(at >= H ? [at - H] : []),
    ...(at % H < H - 1 ? [at + 1] : []),
  ];

  /** cheapest way from the end of `body` to a square `want` accepts, through squares no darker than `shade` */
  const find = (
    body: number[],
    want: (at: number) => boolean,
    shade: number,
    extra: number, // the price of eating a day of `shade` itself on the way
    shut?: Set<number>,
  ): number[] | null => {
    const head = body[body.length - 1];
    const busy = new Map<number, number>();
    for (let k = 1; k < SNAKE; k++)
      busy.set(body[body.length - 1 - k], SNAKE - 1 - k);
    const from = new Map([[head, { back: -1, steps: 0, cost: 0 }]]);
    const lists: number[][] = [[head]]; // squares by cost
    for (let cost = 0; cost < lists.length; cost++)
      for (const at of lists[cost] ?? []) {
        const here = from.get(at);
        if (!here || here.cost !== cost) continue;
        if (at !== head && want(at)) {
          const leg: number[] = [];
          for (let p = at; p !== head; p = from.get(p)?.back ?? head)
            leg.push(p);
          return leg.reverse();
        }
        for (const to of near(at)) {
          if (cell[to] > shade || shut?.has(to)) continue;
          if ((busy.get(to) ?? 0) > here.steps) continue;
          const c = cost + 1 + (extra && cell[to] === shade ? extra : 0);
          if ((from.get(to)?.cost ?? Number.POSITIVE_INFINITY) <= c) continue;
          from.set(to, { back: at, steps: here.steps + 1, cost: c });
          lists[c] ??= [];
          lists[c].push(to);
        }
      }
    return null;
  };

  const path = [3, 2, 1, 0].map((x) => id(x, -1));
  const eat = (want: (at: number) => boolean, shade: number, extra: number) => {
    const skip = new Set<number>(); // no way out of these yet
    for (;;) {
      const leg = find(path, (at) => want(at) && !skip.has(at), shade, extra);
      if (!leg) return;
      const end = leg[leg.length - 1];
      const after = [...path.slice(-SNAKE), ...leg];
      if (!outside(end) && !find(after, outside, shade, 0)) {
        skip.add(end);
        continue;
      }
      path.push(...leg);
      for (const at of leg) cell[at] = 0;
      skip.clear();
    }
  };
  for (let shade = 1; shade <= 4; shade++) {
    if (shade > 1) eat((at) => cell[at] > 0 && cell[at] < shade, shade, 50);
    eat((at) => cell[at] > 0, shade, 0);
  }
  // home: in from the right, along the row above the calendar
  const [a, b, c, d] = path;
  if (path.length > SNAKE)
    path.push(
      ...(find(path, (at) => at === a, 4, 0, new Set([b, c, d])) ?? []),
      b,
      c,
      d,
    );
  return path.map((at) => ({ x: Math.floor(at / H) - 1, y: (at % H) - 1 }));
}
