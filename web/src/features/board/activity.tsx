import { cn } from "@/lib/utils";

const FILL = [
  "var(--gh-0)",
  "var(--gh-1)",
  "var(--gh-2)",
  "var(--gh-3)",
  "var(--gh-4)",
];
/** GitHub's own buckets, by quartile of the person's active days, so one huge day doesn't wash out the rest. */
export function levelsOf(days: number[]) {
  const active = days.filter((d) => d > 0).sort((a, b) => a - b);
  const q = (f: number) =>
    active[Math.min(active.length - 1, Math.floor(active.length * f))] ?? 0;
  const cuts = [q(0.25), q(0.5), q(0.75)];
  return days.map((d) => (d <= 0 ? 0 : 1 + cuts.filter((c) => d > c).length));
}

/** Cells grouped into one path per colour: a whole grid is five short paths instead of hundreds of elements.
 *  Each cell is a plain square; a same-colour stroke with round joins rounds its corners. */
export function cellPaths(
  levels: number[],
  cell: number,
  gap: number,
  rows = 7,
  offset = 0,
  left = 0,
  top = 0,
) {
  const d = ["", "", "", "", ""];
  const inner = cell - 2; // the 2px stroke adds 1px on each side
  levels.forEach((l, i) => {
    const x = left + Math.floor((i + offset) / rows) * (cell + gap) + 1;
    const y = top + ((i + offset) % rows) * (cell + gap) + 1;
    d[l] += `M${x} ${y}h${inner}v${inner}h-${inner}z`;
  });
  return d;
}

export const PATH_PROPS = { strokeWidth: 2, strokeLinejoin: "round" as const };

/** The last 35 days of GitHub contributions as 5 weekly columns, in GitHub's own greens. */
export function ActivityGrid({
  days,
  className,
}: {
  days: number[];
  className?: string;
}) {
  const total = days.reduce((s, c) => s + c, 0);
  const paths = cellPaths(levelsOf(days), 7, 2);
  const cols = Math.ceil(days.length / 7);
  return (
    <svg
      role="img"
      aria-label={`${total} contributions in the last 35 days`}
      width={cols * 9 - 2}
      height={61}
      viewBox={`0 0 ${cols * 9 - 2} 61`}
      className={className}
    >
      {paths.map((d, l) =>
        d ? (
          <path
            key={FILL[l]}
            d={d}
            fill={FILL[l]}
            stroke={FILL[l]}
            {...PATH_PROPS}
          />
        ) : null,
      )}
    </svg>
  );
}

/** Easy / medium / hard as one bar in LeetCode's own colours. */
export function DifficultyBar({
  easy,
  medium,
  hard,
  className,
}: {
  easy: number;
  medium: number;
  hard: number;
  className?: string;
}) {
  const total = easy + medium + hard || 1;
  return (
    <div className={cn("flex w-full flex-col gap-1", className)}>
      <div
        role="img"
        aria-label={`${easy} easy, ${medium} medium, ${hard} hard`}
        className="flex h-1.5 w-full gap-px overflow-hidden rounded-full bg-muted"
      >
        <span
          className="bg-lc-easy"
          style={{ width: `${(easy / total) * 100}%` }}
        />
        <span
          className="bg-lc-medium"
          style={{ width: `${(medium / total) * 100}%` }}
        />
        <span
          className="bg-lc-hard"
          style={{ width: `${(hard / total) * 100}%` }}
        />
      </div>
      <div
        aria-hidden
        className="flex justify-between font-mono text-[11px] tabular-nums"
      >
        <span className="text-lc-easy-ink">{easy}</span>
        <span className="text-lc-medium-ink">{medium}</span>
        <span className="text-lc-hard-ink">{hard}</span>
      </div>
    </div>
  );
}
