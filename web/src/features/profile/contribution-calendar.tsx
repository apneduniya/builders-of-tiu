import { cellPaths, levelsOf, PATH_PROPS } from "@/features/board/activity";
import { CalendarHover } from "./calendar-hover";

const FILL = [
  "var(--gh-0)",
  "var(--gh-1)",
  "var(--gh-2)",
  "var(--gh-3)",
  "var(--gh-4)",
];
const CELL = 11;
const GAP = 3;
const STEP = CELL + GAP;
const LEFT = 30;
const TOP = 18;
const DAY = 86_400_000;

/** A year of GitHub contributions, drawn on the server as one SVG with a path per colour (GitHub's own greens). */
export function ContributionCalendar({
  start,
  days,
}: {
  start: string;
  days: number[];
}) {
  const t0 = Date.parse(`${start}T00:00:00Z`);
  const offset = new Date(t0).getUTCDay(); // rows run Sunday to Saturday, like GitHub
  const levels = levelsOf(days);
  const weeks = Math.ceil((days.length + offset) / 7);
  const width = LEFT + weeks * STEP - GAP;
  const height = TOP + 7 * STEP - GAP;
  const d = cellPaths(levels, CELL, GAP, 7, offset, LEFT, TOP);
  const months: { x: number; label: string }[] = [];
  let last = -1;
  for (let i = 0; i < days.length; i++) {
    const date = new Date(t0 + i * DAY);
    if (date.getUTCDate() === 1 || i === 0) {
      const col = Math.floor((i + offset) / 7);
      if (col - last >= 3 || last < 0) {
        months.push({
          x: LEFT + col * STEP,
          label: date.toLocaleDateString("en-IN", {
            month: "short",
            timeZone: "UTC",
          }),
        });
        last = col;
      }
    }
  }
  const total = days.reduce((s, c) => s + c, 0);
  return (
    <figure className="relative">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="block h-auto w-full"
        role="img"
        aria-label={`GitHub contributions over the last 12 months: ${total} in total, on ${days.filter((x) => x > 0).length} days`}
      >
        {months.slice(i0(months)).map((m) => (
          <text
            key={`${m.label}${m.x}`}
            x={m.x}
            y={11}
            className="fill-muted-foreground text-[10px]"
          >
            {m.label}
          </text>
        ))}
        {[
          [1, "Mon"],
          [3, "Wed"],
          [5, "Fri"],
        ].map(([row, label]) => (
          <text
            key={label}
            x={0}
            y={TOP + Number(row) * STEP + CELL - 2}
            className="fill-muted-foreground text-[10px]"
          >
            {label}
          </text>
        ))}
        {d.map((path, l) =>
          path ? (
            <path
              key={FILL[l]}
              d={path}
              fill={FILL[l]}
              stroke={FILL[l]}
              {...PATH_PROPS}
            />
          ) : null,
        )}
      </svg>
      <CalendarHover
        start={start}
        days={days}
        offset={offset}
        geometry={{ width, left: LEFT, top: TOP, step: STEP, cell: CELL }}
      />
      <figcaption className="mt-3 flex items-center justify-end gap-1.5 text-[11px] text-muted-foreground">
        Less
        {FILL.map((f) => (
          <span
            key={f}
            aria-hidden
            className="size-2.5 rounded-[3px]"
            style={{ background: f }}
          />
        ))}
        More
      </figcaption>
    </figure>
  );
}

// skip a month label that would collide with the first one
const i0 = (m: { x: number }[]) =>
  m.length > 1 && m[1]!.x - m[0]!.x < 3 * STEP ? 1 : 0;
