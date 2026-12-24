import Link from "next/link";
import { LevelPill } from "@/components/pixel/level";
import { LEVEL_STEP } from "@/lib/levels";
import type { BoardId, Person } from "@/lib/types";

const nf = new Intl.NumberFormat("en-IN");

/** "mostly medium": the bar's colours in words. The three counts are under "All stats". */
function mostly(s: NonNullable<Person["lc"]>["solved"]) {
  const k = (["easy", "medium", "hard"] as const).find(
    (k) => s[k] * 2 > s.total,
  );
  return k ? `mostly ${k}` : "easy, medium and hard";
}

/** The one drawing under each number: a row of cells, each filled from 0 to 1. */
function Cells({ of, fill }: { of: number; fill: (i: number) => number }) {
  return (
    <span className="cells" aria-hidden>
      {Array.from({ length: of }, (_, i) => (
        <i
          // biome-ignore lint/suspicious/noArrayIndexKey: a fixed row of cells
          key={i}
          style={
            {
              "--f": `${Math.round(Math.min(1, Math.max(0, fill(i))) * 100)}%`,
            } as React.CSSProperties
          }
        />
      ))}
    </span>
  );
}

/**
 * Who this is in four facts, each readable alone: a label, one value, one row of cells in the level's colour. Anything
 * that needs a second thought (points, gaps, ranks within a year) is under "All stats".
 */
export function Glance({
  p,
  of,
  board,
}: {
  /** a whole Person, or just the facts of someone whose page isn't published yet */
  p: {
    gh: Pick<NonNullable<Person["gh"]>, "level" | "bq" | "rank"> | null;
    lc: Person["lc"];
  };
  of: number;
  board: BoardId;
}) {
  const main = (p.gh ?? p.lc)!;
  const lc = p.lc;
  const step = LEVEL_STEP[main.level];
  return (
    <div className="px-stats px-glance" data-lv={main.level}>
      <div>
        <small>Level</small>
        <LevelPill level={main.level} big />
        <Cells of={5} fill={(i) => step - i} />
        <span className="px-meta">level {step} of 5</span>
      </div>
      <div>
        <small>
          <Link href="/method#bq-builder-quotient">Builder quotient (BQ)</Link>
        </small>
        <span className="v">
          {main.bq.toFixed(1)}
          <em>/10</em>
        </span>
        <Cells of={10} fill={(i) => main.bq - i} />
        <span className="px-meta">
          score for {board === "github" ? "GitHub" : "LeetCode"} work
        </span>
      </div>
      <div>
        <small>Rank</small>
        {main.rank ? (
          <>
            <span className="v">#{main.rank}</span>
            {/* the row is the board, first place on the left; one cell is where they stand */}
            <Cells
              of={20}
              fill={(i) =>
                Number(i === Math.floor(((main.rank! - 1) / of) * 20))
              }
            />
            <span className="px-meta">of {nf.format(of)} active students</span>
          </>
        ) : (
          <>
            <span className="v sm">Resting</span>
            <span className="px-meta">
              {board === "github"
                ? "A rank takes activity on GitHub in 3 of the last 12 weeks."
                : "Nothing solved in 90 days. Back on the board the day after the next one."}
            </span>
          </>
        )}
      </div>
      {lc && (
        <div>
          <small>LeetCode</small>
          <span className="v">
            {nf.format(lc.solved.total)}
            <em> solved</em>
          </span>
          <span className="cells lc" aria-hidden>
            {(["easy", "medium", "hard"] as const).map((k) => (
              <i
                key={k}
                style={{ flexGrow: lc.solved[k], background: `var(--lc-${k})` }}
              />
            ))}
          </span>
          <span className="px-meta">{mostly(lc.solved)}</span>
        </div>
      )}
    </div>
  );
}
