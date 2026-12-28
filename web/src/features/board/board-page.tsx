import { type ReactNode, Suspense } from "react";
import { PixelMark } from "@/components/pixel/mark";
import { PageDrawn } from "@/components/site/drawn";
import { OpenSourceCard } from "@/components/site/star-link";
import { Updated } from "@/components/site/updated";
import { FeedCard } from "@/features/activity/feed-card";
import { CONNECT } from "@/features/claim/connect";
import { RunBand } from "@/features/run/run-band";
import { FIRST } from "@/lib/board";
import { CLAIMS } from "@/lib/claims";
import {
  drawnNow,
  everyone,
  frame,
  snapshot,
  thisWeek,
  updatedAt,
} from "@/lib/data";
import type { BoardId, Level, Row } from "@/lib/types";
import {
  BoardToolbar,
  BoardToolbarStatic,
  ByShow,
  ClearFilters,
  MoreRows,
  RestingNote,
  type Show,
} from "./board";
import { BoardHead, rowsWithBands } from "./board-row";
import { BoardTabs } from "./board-tabs";
import { climbers } from "./climbers";
import { HeroBand, Num } from "./hero-band";
import { LeetCodeLinkNudge } from "./leetcode-link-nudge";
import { MovedUp } from "./moved-up";
import { ClimbersCard, LevelsCard, SolvedCard, WeekCard } from "./side-panels";

// Layout: design/prototypes/strategy/STRATEGY.md (board) and design/prototypes/hero (Dec 2026, direction B). A short band of
// sky: title and subtitle on the left, the top three on the ghat steps at the right; the board starts inside the first screen.
// Titles are a short statement with a full stop; the subtitle says who is ranked and on what, with live numbers set as data.
const COPY: Record<
  BoardId,
  {
    title: ReactNode;
    lede: (n: number, show: Show) => ReactNode;
    podium: string;
    claim: string | null;
    /** what the phone's button says; connecting gives a GitHub rank, not a LeetCode one */
    join: string;
  }
> = {
  github: {
    title: <>Where TIU ships.</>,
    // the resting aren't building right now, and hold no rank
    lede: (n, show) => (
      <>
        <Num>{n}</Num> Techno India University students
        {show === "active" ? " building right now, ranked" : ", scored"} on real
        work: projects people use, merged pull requests and steady weeks.
      </>
    ),
    podium: "Top three on GitHub",
    claim: "to claim your place and get the blue tick.",
    join: "See your rank",
  },
  leetcode: {
    title: <>TIU on LeetCode.</>,
    lede: (n, show) => (
      <>
        <Num>{n}</Num> students whose LeetCode and GitHub point to each other,{" "}
        {show === "active" ? "ranked" : "scored"} on problems, contests and
        rating.
      </>
    ),
    podium: "Top three on LeetCode",
    claim: "to claim your place and get the blue tick.",
    join: "Claim your place",
  },
};

const levelsOf = (list: Row[]) => {
  const c: Partial<Record<Level, number>> = {};
  for (const r of list) c[r.level] = (c[r.level] ?? 0) + 1;
  return c;
};
/** a LeetCode row's activity is its easy, medium and hard counts */
const solvedOf = (list: Row[]) => {
  const solved: [number, number, number] = [0, 0, 0];
  for (const r of list)
    for (const i of [0, 1, 2] as const) solved[i] += r.activity[i] ?? 0;
  return solved;
};

export async function BoardPage({
  board,
  hero,
}: {
  board: BoardId;
  /** Replaces the default hero (used by the hero prototypes at /proto/hero). */
  hero?: ReactNode;
}) {
  const s = await snapshot();
  const lists = {
    github: await everyone("github"),
    leetcode: await everyone("leetcode"),
  };
  const all = lists[board];
  const data = all.filter((r) => r.rank != null);
  const yearOptions = [
    ...new Set(data.map((r) => r.year).filter((y): y is string => !!y)),
  ].sort();
  const deptOptions = [
    ...new Set(data.map((r) => r.dept).filter((d): d is string => !!d)),
  ].sort();
  const totals = (b: BoardId) => ({
    active: lists[b].filter((r) => r.rank != null).length,
    everyone: lists[b].length,
  });
  const counts = { github: totals("github"), leetcode: totals("leetcode") };
  const c = COPY[board];

  return (
    <>
      <PageDrawn {...(await drawnNow())} />
      {hero ?? (
        <HeroBand
          status={
            <>
              <i aria-hidden />
              {/* one span after the square, so the flex gap sits only between square and text and the dot keeps
                  its spaces */}
              <span>
                <Updated at={await updatedAt()} />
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
          lede={
            <ByShow
              active={c.lede(data.length, "active")}
              everyone={c.lede(all.length, "everyone")}
            />
          }
          after={
            <>
              {CLAIMS && c.claim && (
                <>
                  <p className="px-claimlink" data-claim-card>
                    At TIU? <a href={CONNECT}>Connect GitHub</a> {c.claim}
                  </p>
                  {/* phones: a button instead, in the update line's place */}
                  <p className="px-join" data-claim-card>
                    <a href={CONNECT} className="px-btn dark">
                      <PixelMark name="github" size={18} />
                      {c.join}
                    </a>
                  </p>
                </>
              )}
              <MovedUp board={board} />
            </>
          }
          top={data.slice(0, 3)}
          label={c.podium}
          board={board}
        />
      )}
      <section className="px-wrap" aria-labelledby="board-title">
        <h2 id="board-title" className="px-sr">
          {`${board} board`}
        </h2>
        <div className="px-bgrid">
          <div>
            <div className="px-bhead">
              <ByShow
                active={
                  <BoardTabs active={board} show="active" counts={counts} />
                }
                everyone={
                  <BoardTabs active={board} show="everyone" counts={counts} />
                }
              />
              <Suspense fallback={<BoardToolbarStatic />}>
                <BoardToolbar
                  board={board}
                  totals={counts[board]}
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
            <Suspense>
              <RestingNote board={board} />
            </Suspense>
            <BoardHead board={board} />
            {board === "leetcode" && <LeetCodeLinkNudge />}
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
                levelsOf(data),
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
          </div>
          <aside className="px-rail" aria-label="about this board">
            {board === "github" && <FeedCard />}
            {/* the cat sleeps on each board's first side card: the feed on GitHub, this one or the next on LeetCode */}
            <ClimbersCard rows={data} cat={board === "leetcode"} />
            {board === "github" && <WeekCard week={await thisWeek()} />}
            {board === "leetcode" && (
              <ByShow
                active={
                  <SolvedCard
                    split={solvedOf(data)}
                    students={data.length}
                    cat={!climbers(data)}
                  />
                }
                everyone={
                  <SolvedCard
                    split={solvedOf(all)}
                    students={all.length}
                    cat={!climbers(data)}
                  />
                }
              />
            )}
            <div className="px-stick">
              <ByShow
                active={
                  <LevelsCard counts={levelsOf(data)} total={data.length} />
                }
                everyone={
                  <LevelsCard counts={levelsOf(all)} total={all.length} />
                }
              />
              {board === "leetcode" && (
                <section className="px-rcard">
                  <h2>Not here?</h2>
                  <p>
                    Put your GitHub username on your LeetCode profile, or claim
                    your profile and link LeetCode with a one-time code.
                  </p>
                </section>
              )}
              <OpenSourceCard stars={(await frame()).stars} />
            </div>
          </aside>
        </div>
      </section>
      <RunBand />
    </>
  );
}
