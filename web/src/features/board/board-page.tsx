import { Suspense } from "react";
import { PixelScene } from "@/components/pixel/scene";
import { PixelSprite } from "@/components/pixel/sprite";
import { SearchBox } from "@/features/search/search-box";
import { FIRST } from "@/lib/board";
import { CLAIMS } from "@/lib/claims";
import { people, rows, snapshot } from "@/lib/data";
import type { BoardId } from "@/lib/types";
import {
  BoardToolbar,
  BoardToolbarStatic,
  ClearFilters,
  MeBar,
  MoreRows,
} from "./board";
import { BoardHead, BoardRow } from "./board-row";
import { BoardTabs } from "./board-tabs";
import { ClaimCard, LevelsCard, WeekCard } from "./side-panels";

// Layout: design/prototypes/strategy/STRATEGY.md (board). Phone order: intro + search, tabs, rows, this week, levels.
const COPY: Record<
  BoardId,
  { h1: React.ReactNode; lede: string; more: string; claim: string | null }
> = {
  github: {
    h1: (
      <>
        who&apos;s building{" "}
        <span className="px-nw">
          <PixelSprite name="bot" /> at tiu
        </span>
      </>
    ),
    lede: "techno india university students, ranked on what they ship on github.",
    more: " every score shows what it's made of.",
    claim: "to set your year and link leetcode.",
  },
  leetcode: {
    h1: (
      <>
        tiu on{" "}
        <span className="px-nw">
          leetcode <PixelSprite name="star" />
        </span>
      </>
    ),
    lede: "students whose leetcode and github point to each other, ranked on problems, contests and rating.",
    more: " its own board, never mixed with github.",
    claim: "to set your year and department.",
  },
  graduates: {
    h1: (
      <>
        tiu graduates{" "}
        <span className="px-nw">
          who build <PixelSprite name="leaf" />
        </span>
      </>
    ),
    lede: "people who have finished at techno india university, listed with their scores.",
    more: " they never take a place from a student.",
    claim: null,
  },
};

export function BoardPage({ board }: { board: BoardId }) {
  const s = snapshot();
  const updated = new Date(s.generatedAt)
    .toLocaleString("en-IN", {
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
      timeZone: "Asia/Kolkata",
    })
    .toLowerCase();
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
    : new Date(Date.parse(s.generatedAt) + 7 * 864e5)
        .toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          timeZone: "Asia/Kolkata",
        })
        .toLowerCase();
  const levelCounts =
    board === "leetcode" ? s.board.levels.leetcode : s.board.levels.github;

  return (
    <>
      <section className="px-wrap">
        <div className="px-top">
          <PixelScene
            scene={board === "github" ? "river" : "hills"}
            seed={board === "github" ? 11 : board === "leetcode" ? 5 : 2}
          />
          <div className="px-topcard">
            <h1>{c.h1}</h1>
            <p className="px-lede">
              {board === "github"
                ? `${n} `
                : board === "leetcode"
                  ? `${n} `
                  : ""}
              {c.lede}
              <span className="long">{c.more}</span>
            </p>
            <span className="px-fresh">
              <i />
              updated {updated}
            </span>
            <SearchBox />
            {CLAIMS && c.claim && (
              <p className="px-claimlink" data-claim-card>
                on the board? open your profile and press claim {c.claim}
              </p>
            )}
          </div>
        </div>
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
            {board !== "graduates" && (
              <p className="px-bqnote">
                ranked by <a href="/method#bq-builder-quotient">bq</a>, the
                builder quotient: a score out of 10 that shows what it&apos;s
                made of.
              </p>
            )}
            <BoardHead board={board} />
            <ol
              id="board-list"
              data-board-list
              aria-label={
                board === "graduates" ? "graduates" : "ranked students"
              }
              className={board === "graduates" ? "px-lb grad" : "px-lb"}
            >
              {data.slice(0, FIRST).map((r, i) => (
                <BoardRow key={r.id} row={r} board={board} index={i} />
              ))}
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
            {board === "github" && <ClaimCard />}
            {board === "github" && (
              <WeekCard
                people={people()}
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
                  solved between the {counts.leetcode} students on this board.
                </p>
              </section>
            )}
            {board === "graduates" ? (
              <section className="px-rcard">
                <h2>listed, never ranked</h2>
                <p>
                  graduates keep their profiles and scores. ranks are for
                  current students only.
                </p>
              </section>
            ) : (
              <LevelsCard counts={levelCounts} total={n} />
            )}
            {board === "leetcode" && (
              <section className="px-rcard">
                <h2>not here?</h2>
                <p>
                  put your github username on your leetcode profile, or claim
                  your profile and link leetcode with a one-time code.
                </p>
              </section>
            )}
          </aside>
        </div>
      </section>
    </>
  );
}
