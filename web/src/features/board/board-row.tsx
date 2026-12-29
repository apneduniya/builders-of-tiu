import Link from "next/link";
import { memo } from "react";
import { LevelEmblem } from "@/components/pixel/emblem";
import { PartIcon } from "@/components/pixel/part-icon";
import { Avatar } from "@/components/site/avatar";
import {
  type RowGlyph,
  type RowIcon,
  SpriteIcon,
} from "@/components/site/sprite";
import { ClaimedTick } from "@/features/claim/claimed-tick";
import { bq1, displayName, nf } from "@/lib/format";
import { LEVEL_BAND, LEVEL_NAME } from "@/lib/levels";
import type { BoardId, Level, Row } from "@/lib/types";
import { Movement } from "./movement";

const DAY = [
  "6 days ago",
  "5 days ago",
  "4 days ago",
  "3 days ago",
  "2 days ago",
  "Yesterday",
  "Today",
];

/** Seven squares, one per day, filled when the person pushed code that day (GitHub's greens). */
function Week({ daily }: { daily: number[] }) {
  const week = daily.slice(-7);
  const days = week.filter((c) => c > 0).length;
  return (
    <span className="px-wk7">
      <span className="px-sr">active {days} of the last 7 days</span>
      {week.map((c, i) => (
        <i
          // biome-ignore lint/suspicious/noArrayIndexKey: 7 fixed days
          key={i}
          data-c={c === 0 ? 0 : c < 3 ? 1 : c < 6 ? 2 : 3}
          title={`${DAY[i]}: ${c} ${c === 1 ? "contribution" : "contributions"}`}
        />
      ))}
    </span>
  );
}

/** Easy, medium and hard solved, as one bar in LeetCode's colours. */
function Diff({ split }: { split: number[] }) {
  const [e = 0, m = 0, h = 0] = split;
  const t = Math.max(1, e + m + h);
  return (
    <span className="px-diff" title={`${e} easy, ${m} medium, ${h} hard`}>
      <span className="px-sr">
        {e} easy, {m} medium, {h} hard
      </span>
      <i style={{ flexGrow: e / t, background: "#1cbbba" }} />
      <i style={{ flexGrow: m / t, background: "#ffb700" }} />
      <i style={{ flexGrow: h / t, background: "#f63737" }} />
    </span>
  );
}

/** What a row says about its person. Kept as it is while that stays the same: "Everyone" gives every row a new place in the
 *  list, and drawing hundreds of people again for that takes a phone most of a second. */
const RowBody = memo(function RowBody({
  row,
  board,
  compact,
}: {
  row: Row;
  board: BoardId;
  compact?: boolean;
}) {
  const lc = board === "leetcode";
  const marks = (
    [
      row.github && "github",
      row.leetcode && "leetcode",
      row.linkedin && "linkedin",
      // the colour globe turns to a grey blob under the row's greyscale; a line globe reads as "website"
      row.website && "web",
    ] as const
  ).filter(Boolean) as (RowIcon | RowGlyph)[];
  return (
    <div className="px-row">
      <span className={row.rank && row.rank <= 3 ? "px-rk med" : "px-rk"}>
        <span data-rank-num>
          {row.rank ? (
            <>
              <span className="px-sr">rank </span>
              {row.rank}
            </>
          ) : (
            <>
              <span aria-hidden>–</span>
              <span className="px-sr">no rank</span>
            </>
          )}
        </span>
        {!row.move.isNew && <Movement move={row.move} range="d7" />}
      </span>
      <Avatar
        id={row.id}
        name={row.name}
        has={row.avatar}
        src={row.photo}
        size={36}
        fluid // .px-av sets the size: 36px on the board, 32px in compact rows
        className="px-av"
      />
      <Link prefetch={false} href={`/u/${row.id}`} className="px-nm">
        {/* One identity per row, with the accounts as quiet inline marks (like a chess title or flag);
            the handle lives on the profile and in search. "Stands out for" sits under it (.px-why). */}
        <b>
          <span className="t">{displayName(row.name)}</span>
          {row.claimed && <ClaimedTick />}
          {/* compact rows ("around you" on a profile) have no level dividers, so the emblem shows here */}
          {compact && (
            <span className="px-lvm" title={`Level: ${LEVEL_NAME[row.level]}`}>
              <LevelEmblem level={row.level} label />
            </span>
          )}
          {row.rank == null && <span className="px-rest">Resting</span>}
          <span className="px-you">You</span>
          {marks.length > 0 && (
            <span className="px-mk">
              {marks.map((m) => (
                <SpriteIcon key={m} name={m} />
              ))}
            </span>
          )}
        </b>
      </Link>
      <span className="px-why">{row.why}</span>
      {lc ? <Diff split={row.activity} /> : <Week daily={row.activity} />}
      <span className="px-n">
        <span className="px-sr">{lc ? "solved " : "projects "}</span>
        {nf.format(row.a)}
      </span>
      <span className="px-n">
        <span className="px-sr">
          {lc ? "rating " : "outside pull requests "}
        </span>
        {row.b == null ? "–" : nf.format(row.b)}
      </span>
      <span className="px-bqv">
        <span className="px-sr">BQ </span>
        {bq1(row.bq)}
      </span>
    </div>
  );
});

// Server-rendered. Filtering and the "you" highlight are CSS over these data attributes
// (features/board/board.tsx), so the browser hydrates no per-row JavaScript. Columns: pixel.css .px-row.
export function BoardRow({
  row,
  board,
  index,
  setSize,
  compact,
}: {
  row: Row;
  board: BoardId;
  index: number;
  /** students in the whole board: level dividers share the list, so rows say their own place in it */
  setSize?: number;
  /** in a .px-lb.compact list */
  compact?: boolean;
}) {
  return (
    <li
      data-id={row.id}
      data-level={row.level}
      data-year={row.year ?? ""}
      data-dept={row.dept ?? ""}
      data-rank={row.rank ?? ""}
      data-resting={row.rank == null ? "" : undefined}
      data-score={row.score}
      data-bq={row.bq}
      data-name={row.name}
      data-avatar={row.avatar ? "1" : "0"}
      data-more={index >= 50 ? "" : undefined}
      aria-posinset={setSize ? index + 1 : undefined}
      aria-setsize={setSize}
    >
      <RowBody row={row} board={board} compact={compact} />
    </li>
  );
}

/** A divider row where the level changes, like the zones in a league table. Filters hide it with its level.
 *  A hero spot: a heading, few per board, so its emblem may celebrate (ambient motions loop). */
export function BandRow({
  level,
  count,
  index,
}: {
  level: Level;
  count: number;
  index: number;
}) {
  return (
    <li
      className="px-band px-anim-host"
      data-level={level}
      data-band=""
      data-more={index >= 50 ? "" : undefined}
    >
      <LevelEmblem level={level} animate loop />
      <h3>{LEVEL_NAME[level]}</h3>
      <span>{LEVEL_BAND[level]}</span>
      <em>
        {count} {count === 1 ? "person" : "people"}
      </em>
    </li>
  );
}

/** Rows with a level divider wherever the level changes. `prev` is the level just before the first row. */
export function rowsWithBands(
  list: Row[],
  board: BoardId,
  start: number,
  counts: Partial<Record<Level, number>>,
  prev: Level | null = null,
  setSize?: number,
) {
  const out: React.ReactNode[] = [];
  let last = prev;
  list.forEach((r, i) => {
    if (r.level !== last) {
      out.push(
        <BandRow
          key={`band-${r.level}`}
          level={r.level}
          count={counts[r.level] ?? 0}
          index={start + i}
        />,
      );
      last = r.level;
    }
    out.push(
      <BoardRow
        key={r.id}
        row={r}
        board={board}
        index={start + i}
        setSize={setSize}
      />,
    );
  });
  return out;
}

/** Column headings for the board; hidden from screen readers (each row's numbers carry their own labels). */
export function BoardHead({ board }: { board: BoardId }) {
  const lc = board === "leetcode";
  return (
    <div className="px-head" aria-hidden>
      <span className="r">#</span>
      <span className="st">Student</span>
      {lc ? (
        <span className="px-key">
          <i style={{ background: "#1cbbba" }} />E
          <i style={{ background: "#ffb700" }} />M
          <i style={{ background: "#f63737" }} />H
        </span>
      ) : (
        <span className="wk">
          <PartIcon part="consistency" size={12} />
          Last 7 days
        </span>
      )}
      <span className="r">
        <PartIcon part={lc ? "solved" : "projects"} size={12} />
        {lc ? "Solved" : "Projects"}
      </span>
      <span className="r">
        <PartIcon part={lc ? "rating" : "outside"} size={12} />
        {lc ? "Rating" : "PRs"}
      </span>
      <span className="r">
        <Link href="/method#bq-builder-quotient" tabIndex={-1}>
          BQ
        </Link>
      </span>
    </div>
  );
}
