import { PixelSprite } from "@/components/pixel/sprite";
import { Avatar } from "@/components/site/avatar";
import type { Level, Part, Row } from "@/lib/types";
import { ShowAll } from "./view-switch";
import { barHeights } from "./year";

/** The last `n` days of ranks from a list of changes ([date, rank]), one per day. */
export function daily(history: [string, number][], until: string, n: number) {
  const end = Date.parse(`${until.slice(0, 10)}T00:00:00Z`);
  const out: number[] = [];
  for (let d = end - (n - 1) * 864e5; d <= end; d += 864e5) {
    const at = history.findLast(([day]) => Date.parse(`${day}T00:00:00Z`) <= d);
    if (at) out.push(at[1]);
  }
  return out;
}

/** Each score part as a column, full height at its cap. */
function Points({ parts }: { parts: Part[] }) {
  return (
    <span className="pts">
      {parts.map((p) => (
        <i
          key={p.key}
          style={
            {
              "--f": `${Math.round(Math.min(1, p.points / p.max) * 100)}%`,
            } as React.CSSProperties
          }
        />
      ))}
    </span>
  );
}

function Faces({ rows, id }: { rows: Row[]; id: string }) {
  return (
    <span className="fcs">
      {rows.map((r) => (
        <span key={r.id} data-me={r.id === id ? "" : undefined}>
          <Avatar id={r.id} name={r.name} has={r.avatar} size={36} fluid />
        </span>
      ))}
    </span>
  );
}

/** A column a day, taller for a better rank. */
function Ranks({ days }: { days: number[] }) {
  const lo = Math.min(...days);
  const span = Math.max(1, Math.max(...days) - lo);
  return (
    <span className="rks">
      {days.map((r, i) => (
        <i
          // biome-ignore lint/suspicious/noArrayIndexKey: one per day, in order
          key={i}
          style={{ height: 40 - Math.round(((r - lo) / span) * 28) }}
        />
      ))}
    </span>
  );
}

function Weeks({ weekly }: { weekly: number[] }) {
  return (
    <span className="wks">
      {barHeights(weekly.slice(-26), 36).map((h, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: one per week, in order
        <i key={i} data-off={h ? undefined : ""} style={{ height: h || 3 }} />
      ))}
    </span>
  );
}

/**
 * The end of the simple view: what "All stats" adds, each shown as a small drawing of this person's own data. A tile
 * opens All stats at that section; one with nothing behind it is left out.
 */
export function Behind({
  id,
  level,
  parts,
  partsAt,
  near,
  history,
  until,
  weekly,
}: {
  id: string;
  level: Level;
  parts: Part[];
  /** the id of the section heading that lists the parts */
  partsAt: string;
  near: Row[];
  history: [string, number][] | null;
  until: string;
  weekly: number[] | null;
}) {
  const days = history ? daily(history, until, 26) : [];
  const tiles = [
    {
      to: partsAt,
      label: "How the score adds up",
      art: <Points parts={parts} />,
    },
    near.length > 1 && {
      to: "around-title",
      label: "Nearby on the board",
      art: <Faces rows={near} id={id} />,
    },
    days.length > 1
      ? {
          to: "history-title",
          label: "Rank over time",
          art: <Ranks days={days} />,
        }
      : weekly?.some(Boolean) && {
          to: "year-title",
          label: "The year in numbers",
          art: <Weeks weekly={weekly} />,
        },
  ].filter((t) => !!t);
  return (
    <section
      className="px-sec px-behind"
      aria-labelledby="behind-title"
      data-lv={level}
    >
      <h2 id="behind-title">Behind the numbers</h2>
      <ul>
        {tiles.map((t) => (
          <li key={t.to}>
            <ShowAll to={t.to}>
              <span className="art" aria-hidden>
                {t.art}
              </span>
              <span className="lb">
                {t.label}
                <PixelSprite name="arrowRight" size={12} />
              </span>
            </ShowAll>
          </li>
        ))}
      </ul>
    </section>
  );
}
