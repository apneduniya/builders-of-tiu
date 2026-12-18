import { Suspense } from "react";
import { FIRST } from "@/lib/board";
import { people, rows, snapshot } from "@/lib/data";
import type { BoardId } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  BoardToolbar,
  BoardToolbarStatic,
  ClearFilters,
  MeBar,
  MoreRows,
} from "./board";
import { BoardRow, cols } from "./board-row";
import { BoardTabs } from "./board-tabs";
import { Podium } from "./podium";
import { ActiveThisWeek, LevelSplit } from "./side-panels";
import { StatTiles, type Tile } from "./stat-tiles";

export function BoardPage({ board }: { board: BoardId }) {
  const s = snapshot();
  const updated = new Date(s.generatedAt).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });
  const data = rows(board);
  const yearOptions = [
    ...new Set(data.map((r) => r.year).filter((y): y is string => !!y)),
  ].sort();
  const deptOptions = [
    ...new Set(data.map((r) => r.dept).filter((d): d is string => !!d)),
  ].sort();
  const counts = {
    github: s.board.counts.rankedGithub,
    leetcode: s.board.counts.rankedLeetcode,
    graduates: s.board.counts.graduates,
  };
  const tiles: Tile[] =
    board === "leetcode"
      ? [
          {
            label: "On the LeetCode board",
            value: s.board.counts.rankedLeetcode,
            caption: "students with a linked LeetCode",
          },
          {
            label: "Problems solved",
            value: s.board.totals.solved,
            caption: "by those students, all time",
          },
          {
            label: "Rated in contests",
            value: data.filter((r) => r.b != null).length,
            caption: "have a contest rating",
          },
        ]
      : [
          {
            label: "On the board",
            value: s.board.counts.rankedGithub,
            caption: `students, plus ${s.board.counts.graduates} graduates listed`,
          },
          {
            label: "Active this week",
            value: s.board.totals.activeThisWeek,
            caption: "pushed code in the last 7 days",
            trendLabel: "Weekly, last 12 weeks",
            trend: s.board.weekly.activePeople,
            color: "var(--gh-3)",
          },
          {
            label: "Outside PRs",
            value: s.board.totals.outsidePRs,
            caption: "into other people's repos",
          },
        ];

  return (
    <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
      <section className="pt-8 sm:pt-14">
        <h1 className="max-w-[16ch] text-[clamp(2.25rem,5vw,3.5rem)] leading-[1.02] font-semibold tracking-[-0.045em] text-balance">
          {board === "graduates"
            ? "TIU graduates who build"
            : board === "leetcode"
              ? "Who's solving at TIU"
              : "Who's building at TIU"}
        </h1>
        <p className="mt-4 max-w-[58ch] text-base text-pretty text-muted-foreground sm:text-lg">
          {board === "graduates"
            ? "People who have finished at Techno India University. They're listed with their scores and never take a place from a student."
            : board === "leetcode"
              ? "Techno India University students with a linked LeetCode, ranked on what they solve and how they do in contests. Every score shows what it's made of."
              : "Techno India University students whose GitHub says so, ranked on what they ship. Every score shows what it's made of."}
          <span className="mt-2 block text-sm text-faint">
            Updated {updated} IST, once a day.
          </span>
        </p>
      </section>
      {board !== "graduates" && (
        <div className="mt-6">
          <StatTiles tiles={tiles} />
        </div>
      )}
      {board !== "graduates" && <Podium rows={data} board={board} />}
      <section
        aria-labelledby="board-title"
        className="mt-6 overflow-hidden rounded-2xl border border-border bg-card"
      >
        <h2 id="board-title" className="sr-only">
          {board === "graduates"
            ? "Graduates, listed and not ranked"
            : `${board === "leetcode" ? "LeetCode" : "GitHub"} board`}
        </h2>
        <div className="flex flex-col gap-4 p-4 sm:p-6 sm:pb-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <BoardTabs active={board} counts={counts} />
          </div>
          <Suspense fallback={<BoardToolbarStatic board={board} />}>
            <BoardToolbar
              board={board}
              total={data.length}
              hasHistory={s.board.hasHistory}
              yearOptions={yearOptions}
              deptOptions={deptOptions}
            />
          </Suspense>
        </div>
        <div
          aria-hidden
          className={cn(
            cols(board),
            "hidden h-9 border-y border-border bg-muted/60 px-4 text-[11px] font-medium text-muted-foreground sm:grid sm:px-6",
          )}
        >
          {board !== "graduates" && <span>Rank</span>}
          <span>Student</span>
          <span>Level</span>
          <span className="flex gap-4">
            <span className="w-8">BQ</span>
            <span className="hidden lg:inline">What carries it</span>
          </span>
          <span className="hidden text-right lg:block">
            {board === "leetcode" ? "Solved" : "Projects"}
          </span>
          <span className="hidden text-right lg:block">
            {board === "leetcode" ? "Rating" : "Outside PRs"}
          </span>
          <span className="hidden text-right lg:block">
            {board === "leetcode" ? "Easy · Med · Hard" : "Last 5 weeks"}
          </span>
        </div>
        <ol
          id="board-list"
          data-board-list
          aria-label={board === "graduates" ? "Graduates" : "Ranked students"}
          className="-mb-px border-t border-border sm:border-t-0"
        >
          {data.slice(0, FIRST).map((r, i) => (
            <BoardRow key={r.id} row={r} board={board} index={i} />
          ))}
        </ol>
        <div
          id="board-empty"
          className="flex-col items-center gap-3 border-t border-border px-6 py-16 text-center"
        >
          <p className="font-medium">Nobody matches these filters</p>
          <Suspense>
            <ClearFilters />
          </Suspense>
        </div>
        <Suspense>
          <MoreRows board={board} total={data.length} />
        </Suspense>
        <MeBar board={board} />
      </section>
      {board !== "graduates" && (
        <div
          className={cn(
            "mt-4 grid gap-4",
            board === "github" && "lg:grid-cols-[1fr_1.4fr]",
          )}
        >
          {board === "github" && <ActiveThisWeek people={people()} />}
          <LevelSplit
            counts={
              board === "leetcode"
                ? s.board.levels.leetcode
                : s.board.levels.github
            }
            total={
              board === "leetcode"
                ? s.board.counts.rankedLeetcode
                : s.board.counts.rankedGithub
            }
            title={`Where the ${board === "leetcode" ? s.board.counts.rankedLeetcode : s.board.counts.rankedGithub} stand`}
          />
        </div>
      )}
    </div>
  );
}
