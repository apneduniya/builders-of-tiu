import { plural } from "@/lib/format";
import type { Move } from "@/lib/types";
import { cn } from "@/lib/utils";

export type Range = "d7" | "d30";
const SPAN: Record<Range, string> = { d7: "in 7 days", d30: "in 30 days" };

function Arrow({ up }: { up: boolean }) {
  return (
    <svg
      viewBox="0 0 10 10"
      width="9"
      height="9"
      aria-hidden="true"
      focusable="false"
      className={cn(!up && "rotate-180")}
    >
      <title>{up ? "up" : "down"}</title>
      <path d="M5 1.5 8.5 6h-7z" fill="currentColor" />
    </svg>
  );
}

/** A change as an arrow and a number. Both are visual; screen readers get `label`. */
export function Delta({
  d,
  label,
  className,
}: {
  d: number;
  label: string;
  className?: string;
}) {
  if (d === 0)
    return (
      <span className={cn("text-[11px] text-faint", className)}>
        <span aria-hidden="true">–</span>
        <span className="sr-only">{label}</span>
      </span>
    );
  const up = d > 0;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 font-mono text-[11px] tabular-nums",
        up ? "text-up" : "text-down",
        className,
      )}
    >
      <Arrow up={up} />
      <span aria-hidden="true">{Math.abs(d)}</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

/** Rank change over 7 days (rows) or 30 (Climbers). */
export function Movement({
  move,
  range,
  className,
}: {
  move: Move;
  range: Range;
  className?: string;
}) {
  if (move.isNew)
    return (
      <span
        className={cn(
          "rounded bg-muted px-1 text-[10px] font-medium text-muted-foreground",
          className,
        )}
      >
        New
      </span>
    );
  const d = move[range];
  if (d == null) return null;
  const label =
    d === 0
      ? `No change ${SPAN[range]}`
      : `${d > 0 ? "Up" : "Down"} ${plural(Math.abs(d), "place")} ${SPAN[range]}`;
  return <Delta d={d} label={label} className={className} />;
}
