// The "This week" card's numbers and drawing (pure, tested): one square per student per day.

export type WeekDay = {
  /** ISO date */
  date: string;
  /** students with at least one contribution that day */
  students: number;
  contributions: number;
  /** a green level (1 to 4) per student, darkest first */
  levels: number[];
};
export type Week = { active: number; before: number; days: WeekDay[] };

const DAY = 86_400_000;

/** Everyone's days up to the newest day anyone has: who hasn't been asked about since midnight has nothing on it yet. */
export function aligned(
  stats: { daily: number[]; end: string }[],
): { daily: number[][]; end: string } | null {
  const end = stats.reduce((last, s) => (s.end > last ? s.end : last), "");
  if (!end) return null;
  const behind = (s: { end: string }) =>
    Math.round((Date.parse(end) - Date.parse(s.end)) / DAY);
  return {
    end,
    daily: stats.map((s) => [
      ...s.daily,
      ...Array<number>(Math.min(behind(s), 14)).fill(0),
    ]),
  };
}

/** `daily`: each student's contributions per day, oldest first, all ending on `end` (an ISO date). */
export function weekOf(daily: number[][], end: string): Week {
  const last = Date.parse(`${end}T00:00:00Z`);
  const week = daily.map((d) => d.slice(-7));
  // GitHub's way: the levels are quartiles of the week's own active days
  const all = week
    .flat()
    .filter((c) => c > 0)
    .sort((a, b) => a - b);
  const cuts = [0.25, 0.5, 0.75].map((q) => all[Math.floor(all.length * q)]);
  const level = (c: number) => 1 + cuts.filter((q) => c > (q ?? 0)).length;
  const some = (d: number[]) => d.some((c) => c > 0);
  return {
    active: week.filter(some).length,
    before: daily.filter((d) => some(d.slice(-14, -7))).length,
    days: Array.from({ length: 7 }, (_, i) => {
      const on = week
        .map((w) => w[i] ?? 0)
        .filter((c) => c > 0)
        .sort((a, b) => b - a);
      return {
        date: new Date(last - (6 - i) * DAY).toISOString().slice(0, 10),
        students: on.length,
        contributions: on.reduce((s, c) => s + c, 0),
        levels: on.map(level),
      };
    }),
  };
}

/** "7 fewer than last week" */
export function compared({ active, before }: Week): string {
  const d = active - before;
  if (d === 0) return "the same as last week";
  return `${Math.abs(d)} ${d > 0 ? "more" : "fewer"} than last week`;
}

/** Whole-pixel squares in a 34px column. More to a line as days get busier, so the card keeps its height. */
function squares(busiest: number) {
  if (busiest <= 36) return { per: 3, cell: 10, step: 12 };
  if (busiest <= 64) return { per: 4, cell: 7, step: 9 };
  return { per: 5, cell: 6, step: 7 };
}

/** One path per green, stacked from the floor up. */
export function columnPaths(levels: number[], busiest: number) {
  const { per, cell, step } = squares(busiest);
  const height = Math.ceil(levels.length / per) * step;
  const paths = new Map<number, string>();
  levels.forEach((l, i) => {
    const x = (i % per) * step;
    const y = height - cell - Math.floor(i / per) * step;
    paths.set(l, `${paths.get(l) ?? ""}M${x} ${y}h${cell}v${cell}h-${cell}z`);
  });
  return { width: per * step - (step - cell), height, paths: [...paths] };
}
