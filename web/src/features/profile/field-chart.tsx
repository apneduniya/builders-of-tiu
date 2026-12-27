import { LevelEmblem } from "@/components/pixel/emblem";
import { Avatar } from "@/components/site/avatar";
import { LEVEL_NAME } from "@/lib/levels";
import type { BoardId, Level, Person } from "@/lib/types";
import {
  type Field,
  type Layout,
  layoutOf,
  type Mark,
  type Per,
  STEP,
} from "./field";
import { FieldHover } from "./field-hover";

type Whose = Pick<Person, "id" | "name" | "avatar">;

const at = (m: Mark, p: { x: number; y: number } = m) =>
  ({ "--l": m.from, "--x": p.x, "--y": p.y }) as React.CSSProperties;

/** The marked squares, their pointers, the photo and the next rank, for one number of squares to a line. */
function Marks({
  per,
  layout: { me, to },
  person: p,
  rank,
}: {
  per: Per;
  layout: Layout;
  person: Whose;
  rank?: number;
}) {
  return (
    <div className="at" data-per={per} aria-hidden>
      <i className={to ? "me" : "me end"} style={at(me)} />
      {to && <i className="to" style={at(to)} />}
      <span
        className={to ? "ptr" : "ptr end"}
        data-side={me.side}
        style={at(me)}
      />
      {to?.box && (
        <span
          className="ptr end"
          data-side={to.side}
          // side by side under the axis, two pointers would run into each other
          hidden={me.side === "down" && beside(me, to, per)}
          style={at(to)}
        />
      )}
      {me.box && (
        <span className="who" data-side={me.side} style={at(me, me.box)}>
          <Avatar id={p.id} name={p.name} has={p.avatar} size={32} fluid />
        </span>
      )}
      {to?.box && (
        <span
          className="rk"
          data-side={to.side}
          style={
            {
              ...at(to, to.box),
              "--ml": me.from,
              "--mx": me.x,
            } as React.CSSProperties
          }
        >
          #{rank}
        </span>
      )}
    </div>
  );
}
const beside = (a: Mark, b: Mark, per: Per) =>
  a.from === b.from && b.x - a.x < (per === 3 ? 2 : 3);

/**
 * Everyone on the board by BQ, a square per student, under the level they are on. This person's photo points at their
 * square from wherever there is room (layoutOf); the place their next step earns is an open green square with its rank.
 * With no move to make, their own square is the green one.
 */
export function FieldChart({
  field,
  of,
  board,
  person: p,
  level,
  to,
}: {
  /** everyone ranked, as squares (lib/profile.ts) */
  field: Field;
  /** how many they are */
  of: number;
  board: BoardId;
  person: Whose & { bq: number };
  level: Level;
  /** what the next step earns */
  to?: { bq: number; rank: number };
}) {
  const three = layoutOf(field, 3);
  const two = layoutOf(field, 2);
  return (
    <div
      className="px-field"
      style={
        { "--head3": three.head, "--head2": two.head } as React.CSSProperties
      }
      data-under3={three.me.side === "down" || undefined}
      data-under2={two.me.side === "down" || undefined}
    >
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
      <FieldHover
        cols={{ 3: three.cols, 2: two.cols }}
        levels={field.levels}
        board={board}
      >
        <div
          className="sq"
          role="img"
          aria-label={`${of} students by BQ, from 0 to 10, one square each. ${p.name} is at ${p.bq.toFixed(1)}${to ? ` and would be at ${to.bq.toFixed(1)}, #${to.rank}` : ""}.`}
        >
          {field.levels.map((l) => (
            <div
              key={l.level}
              data-lv={l.level}
              style={{ gridColumn: `${l.from + 1} / ${l.to + 1}` }}
            >
              {field.cols.slice(l.from, l.to).map((c, j) => (
                <div
                  // biome-ignore lint/suspicious/noArrayIndexKey: fixed 40 columns
                  key={l.from + j}
                  style={
                    {
                      "--c": l.from + j,
                      // the pile goes up a whole line at a time, three squares to a line (two on phones)
                      "--up3": `steps(${Math.max(1, Math.ceil(c.length / 3))})`,
                      "--up2": `steps(${Math.max(1, Math.ceil(c.length / 2))})`,
                    } as React.CSSProperties
                  }
                >
                  {c.map((k) => (
                    <i key={k} />
                  ))}
                </div>
              ))}
            </div>
          ))}
        </div>
        <Marks per={3} layout={three} person={p} rank={to?.rank} />
        <Marks per={2} layout={two} person={p} rank={to?.rank} />
      </FieldHover>
    </div>
  );
}
