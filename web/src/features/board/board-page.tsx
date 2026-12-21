import { Suspense } from "react";
import { FeedCard } from "@/features/activity/feed-card";
import { FIRST } from "@/lib/board";
import { CLAIMS } from "@/lib/claims";
import { rows, snapshot } from "@/lib/data";
import type { BoardId, Level } from "@/lib/types";
import {
  BoardToolbar,
  BoardToolbarStatic,
  ClearFilters,
  MeBar,
  MoreRows,
} from "./board";
import { BoardHead, rowsWithBands } from "./board-row";
import { BoardTabs } from "./board-tabs";
import { HeroPodium } from "./hero-podium";
import { LevelsCard, WeekCard } from "./side-panels";

// Layout: design/prototypes/strategy/STRATEGY.md (board). The intro sits left (search lives in the header), the top three stand on
// the right, and the board starts inside the first screen. Phone order: intro, podium, tabs, rows, rail.
const COPY: Record<
  BoardId,
  { h1: string; lede: string; podium: string | null; claim: string | null }
> = {
  github: {
    h1: "Who\u2019s building at TIU",
    lede: "Techno India University students, ranked on what they ship on GitHub. Every score shows what it\u2019s made of.",
    podium: "Top three on GitHub",
    claim: "to set your year and link LeetCode.",
  },
  leetcode: {
    h1: "TIU on LeetCode",
    lede: "students whose LeetCode and GitHub point to each other, ranked on problems, contests and rating. Its own board, never mixed with GitHub.",
    podium: "Top three on LeetCode",
    claim: "to set your year and department.",
  },
  graduates: {
    h1: "TIU graduates who build",
    lede: "People who have finished at Techno India University, listed with their scores. They never take a place from a student.",
    podium: null,
    claim: null,
  },
};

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
  const c = COPY[board];
  const n = board === "graduates" ? data.length : counts[board];
  // rank history starts with the first snapshot; movers appear a week later
  const moversFrom = s.board.hasHistory
    ? null
    : new Date(Date.parse(s.generatedAt) + 7 * 864e5).toLocaleDateString(
        "en-IN",
        {
          day: "numeric",
          month: "short",
          timeZone: "Asia/Kolkata",
        },
      );
  const bandCounts: Partial<Record<Level, number>> = {};
  for (const r of data) bandCounts[r.level] = (bandCounts[r.level] ?? 0) + 1;
  const levelCounts =
    board === "leetcode" ? s.board.levels.leetcode : s.board.levels.github;

  return (
    <>
      <section
        className={c.podium ? "px-wrap px-hero" : "px-wrap px-hero solo"}
      >
        <div className="px-intro">
          <p className="px-kick">
            <i aria-hidden />
            Updated {updated}
            {board === "github" && (
              <span className="long">
                {` · ${s.board.totals.activeThisWeek} pushed code this week`}
              </span>
            )}
          </p>
          <h1>{c.h1}</h1>
          <p className="px-lede">
            {board === "graduates" ? c.lede : `${n} ${c.lede}`}
          </p>
          {CLAIMS && c.claim && (
            <p className="px-claimlink" data-claim-card>
              On the board? Open your profile and press <b>Claim</b> {c.claim}
            </p>
          )}
        </div>
        {c.podium && data.length >= 3 && (
          <HeroPodium top={data.slice(0, 3)} label={c.podium} />
        )}
      </section>
      <section className="px-wrap" aria-labelledby="board-title">
        <h2 id="board-title" className="px-sr">
          {board === "graduates"
            ? "graduates, listed and not ranked"
            : `${board} board`}
        </h2>
        <div className="px-bgrid">
          <div>
            <div className="px-bhead">
              <BoardTabs active={board} counts={counts} />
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
            {/* Hidden for now. Restore to show the "Ranked by BQ" note.
            {board !== "graduates" && (
              <p className="px-bqnote">
                Ranked by{" "}
                <a href="/method#bq-builder-quotient">
                  BQ, the builder quotient
                </a>
                <span className="long">
                  : a score out of 10, built from the parts on each profile.
                </span>
                <span className="short">, out of 10.</span>
              </p>
            )}
            */}
            <BoardHead board={board} />
            <ol
              id="board-list"
              data-board-list
              aria-label={
                board === "graduates" ? "graduates" : "ranked students"
              }
              className={board === "graduates" ? "px-lb grad" : "px-lb"}
            >
              {rowsWithBands(
                data.slice(0, FIRST),
                board,
                0,
                bandCounts,
                null,
                data.length,
              )}
            </ol>
            <div id="board-empty" className="px-empty">
              <p>nobody matches these filters</p>
              <Suspense>
                <ClearFilters />
              </Suspense>
            </div>
            <Suspense>
              <MoreRows board={board} total={data.length} />
            </Suspense>
            <MeBar board={board} />
          </div>
          <aside className="px-rail" aria-label="about this board">
            {board === "github" && <FeedCard />}
            {board === "github" && (
              <WeekCard
                weekly={s.board.weekly.contributions}
                active={s.board.totals.activeThisWeek}
                moversFrom={moversFrom}
              />
            )}
            {board === "leetcode" && (
              <section className="px-rcard">
                <h2>
                  {s.board.totals.solved.toLocaleString("en-IN")} problems
                </h2>
                <p>
                  Solved between the {counts.leetcode} students on this board.
                </p>
              </section>
            )}
            {board === "graduates" ? (
              <section className="px-rcard">
                <h2>Listed, never ranked</h2>
                <p>
                  Graduates keep their profiles and scores. Ranks are for
                  current students only.
                </p>
              </section>
            ) : (
              <LevelsCard counts={levelCounts} total={n} />
            )}
            {board === "leetcode" && (
              <section className="px-rcard">
                <h2>Not here?</h2>
                <p>
                  Put your GitHub username on your LeetCode profile, or claim
                  your profile and link LeetCode with a one-time code.
                </p>
              </section>
            )}
          </aside>
        </div>
      </section>
    </>
  );
}
