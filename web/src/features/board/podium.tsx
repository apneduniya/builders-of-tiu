import Link from "next/link";
import { Avatar } from "@/components/site/avatar";
import { bq1 } from "@/lib/format";
import type { BoardId, Row } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Medal } from "./medal";

// Top three in rank order (for screen readers and keyboard), placed 2-1-3 on the grid like a podium.
const PLACE = { 1: "col-start-2", 2: "col-start-1", 3: "col-start-3" } as const;

export function Podium({
  rows,
  board,
}: {
  rows: Row[];
  board: Exclude<BoardId, "graduates">;
}) {
  const top = rows.slice(0, 3);
  if (top.length < 3) return null;
  const lc = board === "leetcode";
  return (
    <section aria-labelledby="podium-title" className="mt-8">
      <div className="flex items-baseline justify-between">
        <h2
          id="podium-title"
          className="text-lg font-semibold tracking-[-0.02em]"
        >
          Top of the {lc ? "LeetCode" : "GitHub"} board
        </h2>
        <Link
          href={lc ? "/method#leetcode" : "/method#github"}
          className="text-sm text-muted-foreground underline decoration-line-2 underline-offset-4 hover:text-foreground"
        >
          How this is scored
        </Link>
      </div>
      <ol className="mt-4 grid grid-cols-[1fr_1.12fr_1fr] items-end gap-2 sm:gap-4">
        {top.map((r) => {
          const first = r.rank === 1;
          return (
            <li
              key={r.id}
              className={cn(
                "group relative row-start-1 rounded-2xl border border-border bg-card px-2 pt-5 pb-4 text-center transition-colors hover:border-line-2 sm:px-5 sm:pt-6 sm:pb-5",
                PLACE[r.rank as 1 | 2 | 3],
                first && "pt-7 sm:pt-8",
              )}
            >
              <div className="relative mx-auto w-max">
                <Avatar
                  id={r.id}
                  name={r.name}
                  has={r.avatar}
                  size={first ? 72 : 56}
                  fluid
                  priority
                  className={cn(
                    first
                      ? "size-16 ring-[3px] ring-brand ring-offset-2 ring-offset-card sm:size-[72px] sm:ring-offset-4"
                      : "size-12 sm:size-14",
                  )}
                />
                <span className="absolute -right-3.5 -bottom-2.5">
                  <Medal place={r.rank as 1 | 2 | 3} size={first ? 32 : 28} />
                </span>
              </div>
              <Link
                prefetch={false}
                href={`/u/${r.id}`}
                className="mt-4 block min-h-6 truncate text-sm leading-6 font-semibold tracking-[-0.02em] after:absolute after:inset-0 after:rounded-2xl after:content-[''] sm:text-base"
              >
                <span className="sr-only">Place {r.rank}: </span>
                {r.name}
              </Link>
              <p className="hidden text-xs text-faint sm:block">
                @{r.github ?? r.leetcode}
              </p>
              <p
                className={cn(
                  "mt-3 font-mono leading-none tracking-[-0.04em] tabular-nums",
                  first
                    ? "text-3xl text-brand sm:text-[2.75rem]"
                    : "text-2xl sm:text-4xl",
                )}
              >
                <span className="sr-only">BQ </span>
                {bq1(r.bq)}
              </p>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
