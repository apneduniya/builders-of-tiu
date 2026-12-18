import Link from "next/link";
import { Avatar } from "@/components/site/avatar";
import { SpriteIcon } from "@/components/site/sprite";
import { bq1, nf } from "@/lib/format";
import type { BoardId, Row } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ActivityGrid, DifficultyBar } from "./activity";
import { LevelBadge } from "./level-badge";
import { Movement } from "./movement";

// Column templates. The graduates board has no rank column: graduates are listed, never ranked.
export const cols = (board: BoardId) =>
  board === "graduates"
    ? "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 sm:grid-cols-[minmax(0,1fr)_8.5rem_11rem] lg:grid-cols-[minmax(0,17rem)_9rem_minmax(14rem,1fr)_5rem_5.5rem_6.5rem]"
    : "grid grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-x-3 sm:grid-cols-[3.25rem_minmax(0,1fr)_8.5rem_11rem] lg:grid-cols-[3.5rem_minmax(0,17rem)_9rem_minmax(14rem,1fr)_5rem_5.5rem_6.5rem]";

// Server-rendered. Filtering, the movement range and the "you" highlight are CSS over these data attributes
// (features/board/board.tsx), so the browser hydrates no per-row JavaScript.
export function BoardRow({
  row,
  board,
  index,
}: {
  row: Row;
  board: BoardId;
  index: number;
}) {
  const lc = board === "leetcode" || (board === "graduates" && !row.github);
  const handle = row.github ?? row.leetcode;
  const meta = [row.year && `${row.year} year`, row.dept]
    .filter(Boolean)
    .join(" · ");
  const ranked = board !== "graduates";
  return (
    <li
      data-id={row.id}
      data-level={row.level}
      data-year={row.year ?? ""}
      data-dept={row.dept ?? ""}
      data-rank={row.rank ?? ""}
      data-score={row.score}
      data-bq={row.bq}
      data-name={row.name}
      data-avatar={row.avatar ? "1" : "0"}
      data-more={index >= 50 ? "" : undefined}
      className="group relative border-b border-border has-[a[href^='/u/']:focus-visible]:outline-2 has-[a[href^='/u/']:focus-visible]:-outline-offset-2 has-[a[href^='/u/']:focus-visible]:outline-ring"
    >
      <div
        className={cn(
          cols(board),
          "min-h-[4.25rem] px-4 pt-2.5 pb-1.5 sm:px-6 sm:pb-2.5",
        )}
      >
        {ranked && (
          <div className="flex flex-col items-start">
            <span
              data-rank-num
              className="font-mono text-[15px] text-foreground tabular-nums"
            >
              <span className="sr-only">Rank </span>
              {row.rank ?? "–"}
            </span>
            {row.move.isNew ? (
              <Movement move={row.move} range="d7" />
            ) : (
              (["d7", "d30", "d365"] as const).map((r) =>
                row.move[r] == null ? null : (
                  <span key={r} data-mv={r}>
                    <Movement move={row.move} range={r} />
                  </span>
                ),
              )
            )}
          </div>
        )}
        <div className="flex min-w-0 items-center gap-3">
          <Avatar id={row.id} name={row.name} has={row.avatar} size={40} />
          <div className="min-w-0">
            <Link
              prefetch={false}
              href={`/u/${row.id}`}
              className="block min-h-6 truncate leading-6 font-medium tracking-[-0.01em] underline-offset-4 decoration-line-2 outline-none group-hover:underline after:absolute after:inset-0 after:content-['']"
            >
              {row.name}
              <span
                data-you
                className="ml-2 rounded bg-brand px-1.5 py-0.5 align-[2px] text-[10px] font-semibold text-brand-foreground"
              >
                You
              </span>
            </Link>
            <p className="mt-0.5 truncate text-xs text-muted-foreground sm:hidden">
              {row.why}
            </p>
            <div className="mt-0.5 hidden items-center gap-2 text-xs text-faint sm:flex">
              <span className="truncate">@{handle}</span>
              {/* the profile has these links too; here they stay out of the tab order so each row is one stop */}
              <span className="relative z-10 flex items-center">
                {row.github && (
                  <a
                    href={`https://github.com/${row.github}`}
                    aria-label={`${row.name} on GitHub`}
                    tabIndex={-1}
                    className="grid size-6 place-items-center rounded hover:text-foreground"
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    <SpriteIcon name="github" size={13} />
                  </a>
                )}
                {row.leetcode && (
                  <a
                    href={`https://leetcode.com/u/${row.leetcode}/`}
                    aria-label={`${row.name} on LeetCode`}
                    tabIndex={-1}
                    className="grid size-6 place-items-center rounded hover:text-foreground"
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    <SpriteIcon name="leetcode" size={12} />
                  </a>
                )}
                {row.linkedin && (
                  <a
                    href={row.linkedin}
                    aria-label={`${row.name} on LinkedIn`}
                    tabIndex={-1}
                    className="grid size-6 place-items-center rounded hover:text-foreground"
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    <SpriteIcon name="linkedin" size={13} />
                  </a>
                )}
                {row.website && (
                  <a
                    href={row.website}
                    aria-label={`${row.name}'s website`}
                    tabIndex={-1}
                    className="grid size-6 place-items-center rounded hover:text-foreground"
                    rel="noopener noreferrer nofollow"
                    target="_blank"
                  >
                    <SpriteIcon name="globe" size={13} />
                  </a>
                )}
              </span>
              {meta && (
                <span className="hidden truncate sm:inline">· {meta}</span>
              )}
            </div>
          </div>
        </div>
        <div className="hidden sm:block">
          <LevelBadge level={row.level} />
        </div>
        <div className="flex min-w-0 flex-col items-end sm:items-stretch">
          <div className="flex min-w-0 items-baseline gap-4">
            <span className="w-8 shrink-0 text-right font-mono text-[15px] font-medium tabular-nums sm:text-left">
              <span className="sr-only">BQ </span>
              {bq1(row.bq)}
            </span>
            <span
              className="hidden truncate text-xs text-muted-foreground lg:inline"
              title={row.why}
            >
              {row.why}
            </span>
          </div>
        </div>
        <div className="hidden text-right lg:block">
          <span className="inline-flex items-center gap-1.5 font-mono text-sm tabular-nums">
            <SpriteIcon
              name={lc ? "solved" : "projects"}
              size={13}
              className="text-faint"
            />
            {nf.format(row.a)}
          </span>
          <span className="block text-[11px] text-faint">
            {lc ? "solved" : "projects"}
          </span>
        </div>
        <div className="hidden text-right lg:block">
          <span className="inline-flex items-center gap-1.5 font-mono text-sm tabular-nums">
            <SpriteIcon
              name={lc ? "rating" : "pr"}
              size={13}
              className="text-faint"
            />
            {row.b == null ? "–" : nf.format(row.b)}
          </span>
          <span className="block text-[11px] text-faint">
            {lc ? "rating" : "merged PRs"}
          </span>
        </div>
        <div className="hidden justify-end lg:flex">
          {lc ? (
            <DifficultyBar
              easy={row.activity[0] ?? 0}
              medium={row.activity[1] ?? 0}
              hard={row.activity[2] ?? 0}
              className="w-24"
            />
          ) : (
            <ActivityGrid days={row.activity} />
          )}
        </div>
      </div>
    </li>
  );
}
