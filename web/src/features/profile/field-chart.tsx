import { LevelEmblem } from "@/components/pixel/emblem";
import { Avatar } from "@/components/site/avatar";
import { LEVEL_NAME } from "@/lib/levels";
import type { BoardId, Level, Row } from "@/lib/types";
import { fieldOf, OPEN, type Place, STEP } from "./field";
import { FieldHover } from "./field-hover";

const at = ({ col, pos }: Place) =>
  ({ "--c": col, "--x": pos }) as React.CSSProperties;

/**
 * Everyone on the board by BQ, a square per student, under the level they are on. This person stands on the bottom
 * line with their photo under them; the place their next step earns is an open green square with its rank. With no
 * move to make, their own square is the green one.
 */
export function FieldChart({
  rows,
  board,
  id,
  level,
  to,
}: {
  /** everyone ranked, in board order */
  rows: Row[];
  board: BoardId;
  id: string;
  level: Level;
  /** what the next step earns */
  to?: { bq: number; rank: number };
}) {
  const i = rows.findIndex((r) => r.id === id);
  const p = rows[i];
  if (!p) return null;
  const field = fieldOf(rows, i, to?.bq);
  return (
    <div className="px-field">
      <ul className="lv">
        {field.levels.map((l) => (
          <li
            key={l.level}
            data-on={l.level === level || undefined}
            style={{ gridColumn: `${l.from + 1} / ${l.to + 1}` }}
          >
            <LevelEmblem level={l.level} />
            <b>{LEVEL_NAME[l.level]}</b>
            <em>
              {l.count}
              <span className="px-sr"> students</span>
            </em>
            <small>
              {l.from === 0 && "BQ "}
              {l.from * STEP}–{l.to * STEP}
            </small>
          </li>
        ))}
      </ul>
      <FieldHover cols={field.cols} board={board}>
        <div
          className="sq"
          role="img"
          aria-label={`${rows.length} students by BQ, from 0 to 10, one square each. ${p.name} is at ${p.bq.toFixed(1)}${to ? ` and would be at ${to.bq.toFixed(1)}, #${to.rank}` : ""}.`}
        >
          {field.levels.flatMap((l) =>
            field.cols.slice(l.from, l.to).map((c, j) => {
              const n = l.from + j;
              return (
                <div
                  key={n}
                  data-lv={l.level}
                  data-first={j === 0 || undefined}
                  style={
                    {
                      "--c": n,
                      // the pile goes up a whole line at a time, three squares to a line (two on phones)
                      "--up3": `steps(${Math.max(1, Math.ceil(c.length / 3))})`,
                      "--up2": `steps(${Math.max(1, Math.ceil(c.length / 2))})`,
                    } as React.CSSProperties
                  }
                >
                  {c.map((k) => (
                    <i
                      key={k}
                      className={
                        k === OPEN
                          ? "to"
                          : k === i
                            ? field.to
                              ? "me"
                              : "me end"
                            : undefined
                      }
                    />
                  ))}
                </div>
              );
            }),
          )}
        </div>
      </FieldHover>
      <div className="at" aria-hidden>
        <span className={field.to ? "ptr" : "ptr end"} style={at(field.me)} />
        <span className="who" style={at(field.me)}>
          <Avatar id={p.id} name={p.name} has={p.avatar} size={32} fluid />
        </span>
        {field.to && to && (
          <>
            <span className="ptr end" style={at(field.to)} />
            <span
              className="rk"
              style={
                {
                  ...at(field.to),
                  "--mc": field.me.col,
                  "--mx": field.me.pos,
                } as React.CSSProperties
              }
            >
              #{to.rank}
            </span>
          </>
        )}
      </div>
    </div>
  );
}
