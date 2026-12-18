import { AnchorPopover } from "@/components/site/anchor-popover";
import type { Row } from "@/lib/types";
import { cn } from "@/lib/utils";

// The signature: every score is drawn as the parts it is made of: points out of 100, which BQ reads on a 10-point curve.
// Greys step from dark to light in the order SCORING.md lists the parts; the empty track is what is still on the table.
const SHADES = [
  "bg-foreground",
  "bg-foreground/75",
  "bg-foreground/55",
  "bg-foreground/40",
  "bg-foreground/30",
  "bg-foreground/22",
  "bg-foreground/16",
];

export function ScoreStrip({
  parts,
  className,
  height = 6,
}: {
  parts: Row["parts"];
  className?: string;
  height?: number;
}) {
  const label = parts
    .map((p) => `${p.label} ${p.points} of ${p.max}`)
    .join(", ");
  return (
    <div
      role="img"
      aria-label={`Score parts: ${label}`}
      className={cn(
        "flex w-full gap-px overflow-hidden rounded-full bg-muted",
        className,
      )}
      style={{ height }}
    >
      {parts.map((p, i) =>
        p.points > 0 ? (
          <span
            key={p.key}
            title={`${p.label}: ${p.points} of ${p.max}`}
            className={cn("h-full", SHADES[i % SHADES.length])}
            style={{ width: `${p.points}%` }}
          />
        ) : null,
      )}
    </div>
  );
}

export const STRIP_SHADES = SHADES;

/** A key for the strip, shown on demand with the native popover (no JavaScript). */
export function StripKey({
  parts,
  id,
}: {
  parts: { key: string; label: string; max: number }[];
  id: string;
}) {
  return (
    <>
      <button
        type="button"
        popoverTarget={id}
        className="text-xs text-muted-foreground underline decoration-line-2 underline-offset-4 hover:text-foreground"
      >
        What the bar shows
      </button>
      <div
        id={id}
        popover="auto"
        data-anchored
        className="fixed m-0 w-[min(18rem,calc(100vw-1rem))] rounded-xl border border-border bg-popover p-4 text-sm text-popover-foreground shadow-lg"
      >
        <p className="font-medium">Each score, split into its parts</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Points out of 100; BQ reads them on a 10-point scale. Each part has a
          cap, shown after its name. The empty end is what is still on the
          table.
        </p>
        <ul className="mt-3 space-y-1.5">
          {parts.map((p, i) => (
            <li key={p.key} className="flex items-center gap-2.5 text-xs">
              <i
                aria-hidden
                className={cn(
                  "size-2.5 shrink-0 rounded-[3px]",
                  SHADES[i % SHADES.length],
                )}
              />
              <span className="flex-1">{p.label}</span>
              <span className="font-mono text-muted-foreground tabular-nums">
                up to {p.max}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <AnchorPopover id={id} />
    </>
  );
}
