import Link from "next/link";
import { LevelMini, LevelPill } from "@/components/pixel/level";
import { Avatar } from "@/components/site/avatar";
import { SpriteIcon } from "@/components/site/sprite";
import { bq1, nf } from "@/lib/format";
import type { BoardId, Row } from "@/lib/types";
import { Movement } from "./movement";

// Server-rendered. Filtering, the movement range and the "you" highlight are CSS over these data attributes
// (features/board/board.tsx), so the browser hydrates no per-row JavaScript. Columns: pixel.css .px-row.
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
  const handle = (lc ? row.leetcode : row.github) ?? row.github ?? row.leetcode;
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
    >
      <div className="px-row">
        {ranked && (
          <span className={row.rank && row.rank <= 3 ? "px-rk med" : "px-rk"}>
            <span data-rank-num>
              <span className="px-sr">rank </span>
              {row.rank ?? "–"}
            </span>
            {row.move.isNew ? (
              <small>new</small>
            ) : (
              (["d7", "d30", "d365"] as const).map((r) =>
                row.move[r] == null ? null : (
                  <span key={r} data-mv={r}>
                    <Movement move={row.move} range={r} />
                  </span>
                ),
              )
            )}
          </span>
        )}
        <Avatar
          id={row.id}
          name={row.name}
          has={row.avatar}
          size={36}
          className="px-av"
        />
        <Link prefetch={false} href={`/u/${row.id}`} className="px-nm">
          <b>
            {row.name}
            <span className="px-you">you</span>
          </b>
          <span>
            <LevelMini level={row.level} />
            <span className="hd">@{handle}</span>
            {row.github && <SpriteIcon name="github" size={12} />}
            {row.leetcode && <SpriteIcon name="leetcode" size={11} />}
            {row.linkedin && <SpriteIcon name="linkedin" size={12} />}
            {row.website && <SpriteIcon name="globe" size={12} />}
          </span>
        </Link>
        <LevelPill level={row.level} />
        <span className="px-bqv">
          <span className="px-sr">bq </span>
          {bq1(row.bq)}
        </span>
        <span className="px-why">{row.why.toLowerCase()}</span>
        {lc ? (
          <>
            <span className="px-n">
              <span className="px-sr">solved </span>
              {nf.format(row.a)}
            </span>
            <span className="px-n">
              <span className="px-sr">rating </span>
              {row.b == null ? "–" : nf.format(row.b)}
            </span>
          </>
        ) : (
          <>
            <span className="px-n">
              <span className="px-sr">projects </span>
              {nf.format(row.a)}
            </span>
            <span className="px-n">
              <span className="px-sr">outside prs </span>
              {row.b == null ? "–" : nf.format(row.b)}
            </span>
          </>
        )}
      </div>
    </li>
  );
}

/** Column headings for the board; hidden from screen readers (each row's numbers carry their own labels). */
export function BoardHead({ board }: { board: BoardId }) {
  const lc = board === "leetcode";
  const grad = board === "graduates";
  return (
    <div className={grad ? "px-head grad" : "px-head"} aria-hidden>
      {!grad && <span className="r">#</span>}
      <span />
      <span>student</span>
      <span>level</span>
      <span className="r">
        <Link href="/method#bq-builder-quotient" tabIndex={-1}>
          bq
        </Link>
      </span>
      <span>what carries it</span>
      <span className="r">{lc ? "solved" : "projects"}</span>
      <span className="r">{lc ? "rating" : "outside prs"}</span>
    </div>
  );
}
