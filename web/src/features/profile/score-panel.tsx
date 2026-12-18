import Link from "next/link";
import { ArrowUp } from "reicon-react";
import { fastestWayUp } from "@/lib/advice";
import { score1 } from "@/lib/format";
import type { Level, Part } from "@/lib/types";
import { cn } from "@/lib/utils";
import { LevelBadge } from "../board/level-badge";
import { ScoreStrip, STRIP_SHADES } from "../board/score-strip";

/** The signature expanded: the score, the strip, and every part with what it counted and what's left. */
export function ScorePanel({
  method,
  title,
  icon,
  score,
  bq,
  level,
  parts,
  flags,
  children,
}: {
  /** anchor on the methodology page for this board */
  method: "github" | "leetcode";
  title: string;
  icon: React.ReactNode;
  score: number;
  bq: number;
  level: Level;
  parts: Part[];
  flags: string[];
  children?: React.ReactNode;
}) {
  const tip = fastestWayUp(parts);
  return (
    <section
      className="h-full rounded-2xl border border-border bg-card p-5 sm:p-6"
      aria-label={`${title} score`}
    >
      <div className="flex items-start justify-between gap-4">
        <h2 className="flex items-center gap-2 font-semibold tracking-[-0.02em]">
          {icon}
          {title}
        </h2>
        <LevelBadge level={level} />
      </div>
      <Link
        href={method === "github" ? "/method#github" : "/method#leetcode"}
        className="mt-1 inline-block text-xs text-muted-foreground underline decoration-line-2 underline-offset-4 hover:text-foreground"
      >
        How this is scored
      </Link>
      <p className="mt-4 flex items-baseline gap-2">
        <span className="font-mono text-5xl leading-none tracking-[-0.05em] tabular-nums">
          {bq.toFixed(1)}
        </span>
        <span className="text-sm text-muted-foreground">
          BQ · {score1(score)} of 100 points
        </span>
      </p>
      <ScoreStrip parts={parts} height={10} className="mt-4" />
      <ul className="mt-5 divide-y divide-border">
        {parts.map((p, i) => (
          <li
            key={p.key}
            className="grid grid-cols-[0.625rem_minmax(0,1fr)_auto] items-center gap-x-3 py-2.5"
          >
            <i
              aria-hidden
              className={cn(
                "size-2.5 rounded-[3px]",
                STRIP_SHADES[i % STRIP_SHADES.length],
              )}
            />
            <div className="min-w-0">
              <p className="text-sm font-medium">{p.label}</p>
              <p className="truncate text-xs text-faint">{p.detail}</p>
            </div>
            <p className="text-right font-mono text-sm tabular-nums">
              {score1(p.points)}
              <span className="text-faint"> / {p.max}</span>
            </p>
          </li>
        ))}
      </ul>
      {tip && (
        <div className="mt-4 flex gap-3 rounded-xl bg-muted p-3.5 text-sm">
          <ArrowUp
            size={16}
            className="mt-0.5 shrink-0 text-foreground"
            aria-hidden
          />
          <p className="text-muted-foreground">
            <span className="font-medium text-foreground">
              Fastest way up: {tip.label.toLowerCase()}
            </span>
            , up to {tip.gain} more points. {tip.text}
          </p>
        </div>
      )}
      {flags.length > 0 && (
        <p className="mt-3 text-xs text-faint">Note: {flags.join("; ")}.</p>
      )}
      {children}
    </section>
  );
}
