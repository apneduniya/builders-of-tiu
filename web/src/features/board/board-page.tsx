import { type ReactNode, Suspense } from "react";
import { FeedCard } from "@/features/activity/feed-card";
import { RunBand } from "@/features/run/run-band";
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
import { HeroBand, Num } from "./hero-band";
import { LevelsCard, WeekCard } from "./side-panels";

// Layout: design/prototypes/strategy/STRATEGY.md (board) and design/prototypes/hero (Dec 2026, direction B). A short band of
// sky: title and subtitle on the left, the top three on the ghat steps at the right; the board starts inside the first screen.
// Titles are a short statement with a full stop; the subtitle says who is ranked and on what, with live numbers set as data.
const COPY: Record<
  BoardId,
  {
    title: ReactNode;
    lede: (n: number) => ReactNode;
    podium: string;
    claim: string | null;
  }
> = {
  github: {
    title: <>Where TIU ships.</>,
    lede: (n) => (
      <>
        <Num>{n}</Num> Techno India University students, ranked on real work:
        projects people use, merged pull requests and steady weeks.
      </>
    ),
    podium: "Top three on GitHub",
    claim: "to set your year and link LeetCode.",
  },
  leetcode: {
    title: <>TIU on LeetCode.</>,
    lede: (n) => (
      <>
        <Num>{n}</Num> students whose LeetCode and GitHub point to each other,
        ranked on problems, contests and rating.
      </>
    ),
    podium: "Top three on LeetCode",
    claim: "to set your year and department.",
  },
};

export function BoardPage({
  board,
  hero,
}: {
  board: BoardId;
  /** Replaces the default hero (used by the hero prototypes at /proto/hero). */
  hero?: ReactNode;
}) {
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
  };
  const c = COPY[board];
  const n = counts[board];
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
      {hero ?? (
        <HeroBand
          kicker={
            <>
              <i aria-hidden />
              {/* one span after the square, so the flex gap sits only between square and text and the dot keeps
                  its spaces */}
              <span>
                Updated {updated}
                {board === "github" && (
                  <span className="long">
                    {" · "}
                    <Num>{s.board.totals.activeThisWeek}</Num> pushed code this
                    week
                  </span>
                )}
              </span>
            </>
          }
          title={c.title}
          lede={c.lede(n)}
          after={
            CLAIMS &&
            c.claim && (
              <p className="px-claimlink" data-claim-card>
                On the board? Open your profile and press <b>Claim</b> {c.claim}
              </p>
            )
          }
          top={data.slice(0, 3)}
          label={c.podium}
        />
      )}
      <section className="px-wrap" aria-labelledby="board-title">
        <h2 id="board-title" className="px-sr">
          {`${board} board`}
        </h2>
        <div className="px-bgrid">
          <div>
            <div className="px-bhead">
              <BoardTabs active={board} counts={counts} />
              <Suspense fallback={<BoardToolbarStatic />}>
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
              aria-label="ranked students"
              className="px-lb"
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
            <LevelsCard counts={levelCounts} total={n} />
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
      <RunBand />
    </>
  );
}
