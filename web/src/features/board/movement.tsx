import type { Move } from "@/lib/types";
import { cn } from "@/lib/utils";

export type Range = "d7" | "d30" | "d365";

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

/** Rank change over the chosen range. Arrows and numbers are visual; screen readers get the sentence. */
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
  if (d === 0)
    return (
      <span className={cn("text-[11px] text-faint", className)}>
        <span aria-hidden="true">–</span>
        <span className="sr-only">No change</span>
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
      <span className="sr-only">{`${up ? "Up" : "Down"} ${Math.abs(d)} places`}</span>
    </span>
  );
}
