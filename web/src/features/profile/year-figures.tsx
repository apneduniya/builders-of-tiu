import { nf } from "@/lib/format";
import { shades } from "./snake-path";
import { barHeights, longestRun, runDates } from "./year";

const W = 259; // 52 weeks of 4px and a 1px gap, or 26 squares of 8px and a 2px gap (258)
const H = 18; // two rows of squares
const BAR = 30; // the bars rise into the space over the squares, so all three stand on one line

/** One path per shade: `cells` are [shade, x, y, width, height]. */
function Drawing({
  cells,
  height = H,
}: {
  cells: [number, number, number, number, number][];
  height?: number;
}) {
  return (
    <svg
      viewBox={`0 0 ${W} ${height}`}
      width={W}
      height={height}
      shapeRendering="crispEdges"
      aria-hidden
      focusable="false"
    >
      {[0, 1, 2, 3, 4].map((shade) => {
        const d = cells
          .filter((c) => c[0] === shade)
          .map(([, x, y, w, h]) => `M${x} ${y}h${w}v${h}h-${w}z`)
          .join("");
        return d && <path key={shade} fill={`var(--gh-${shade})`} d={d} />;
      })}
    </svg>
  );
}

/**
 * What the year adds up to, each figure over a drawing of the thing it counts: a bar a week for the contributions, a
 * square a week for the active weeks, a square a day for the streak, in the shades those days have in the calendar.
 */
export function YearFigures({
  contributions,
  activeWeeks,
  longestStreak,
  weekly,
  calendar,
  calendarStart,
}: {
  contributions: number;
  activeWeeks: number;
  longestStreak: number;
  weekly: number[];
  calendar: number[];
  calendarStart: string;
}) {
  const run = longestRun(calendar);
  const shade = shades(calendar).slice(run.at, run.at + run.n);
  // up to 52 days the squares match the weeks beside them; a longer streak takes smaller ones
  const [step, size, per] = run.n > 52 ? [5, 4, 52] : [10, 8, 26];
  const rows = Math.max(1, Math.ceil(run.n / per));
  return (
    <ul className="px-year">
      <li>
        <b>{nf.format(contributions)}</b>
        <span>{contributions === 1 ? "contribution" : "contributions"}</span>
        <Drawing
          height={BAR}
          cells={barHeights(weekly, BAR).map((h, i) =>
            h ? [3, i * 5, BAR - h, 4, h] : [0, i * 5, BAR - 2, 4, 2],
          )}
        />
      </li>
      <li>
        <b>{activeWeeks}</b>
        <span>of 52 weeks active</span>
        <Drawing
          cells={weekly.map((w, i) => [
            w > 0 ? 3 : 0,
            (i % 26) * 10,
            Math.floor(i / 26) * 10,
            8,
            8,
          ])}
        />
      </li>
      <li>
        <b>{longestStreak}</b>
        <span>
          {longestStreak === 1 ? "day" : "days"} in a row
          <span className="px-sr">, the longest streak</span>
        </span>
        {run.n > 0 && <small>{runDates(calendarStart, run.at, run.n)}</small>}
        <Drawing
          height={Math.max(H, rows * step - (step - size))}
          cells={
            run.n
              ? shade.map((s, i) => [
                  s,
                  (i % per) * step,
                  Math.floor(i / per) * step,
                  size,
                  size,
                ])
              : [[0, 0, 0, 8, 8]]
          }
        />
      </li>
    </ul>
  );
}
