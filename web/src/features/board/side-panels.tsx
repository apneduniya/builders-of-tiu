import Link from "next/link";
import { LevelEmblem } from "@/components/pixel/emblem";
import { SleepingCat } from "@/components/pixel/sleeping-cat";
import { Avatar } from "@/components/site/avatar";
import { NameMarks } from "@/components/site/name-marks";
import { CLAIMS } from "@/lib/claims";
import { displayName } from "@/lib/format";
import { LEVEL_BAND, LEVEL_NAME, LEVEL_ORDER } from "@/lib/levels";
import type { Level, Row } from "@/lib/types";
import { cn } from "@/lib/utils";
import { climbers } from "./climbers";
import { Num } from "./hero-band";
import { Delta, Movement } from "./movement";
import { PER_LINE_WIDE, pile } from "./solved";
import { columnPaths, compared, type Week } from "./week";

/** Five levels as a ladder: what each means and how many people are on it. */
export function LevelsCard({
  counts,
  total,
}: {
  counts: Partial<Record<Level, number>>;
  total: number;
}) {
  return (
    <section className="px-rcard" aria-labelledby="levels-title">
      <h2 id="levels-title">Where the {total} stand</h2>
      <p>Five levels. Everyone starts at Newcomer.</p>
      <div>
        {LEVEL_ORDER.map((l) => (
          <div key={l} className="px-lvrow">
            <LevelEmblem level={l} />
            <div>
              <b>{LEVEL_NAME[l]}</b>
              <small>{LEVEL_BAND[l]}</small>
            </div>
            <em>{counts[l] ?? 0}</em>
            <i
              className="px-share"
              style={{
                width: `${((counts[l] ?? 0) / Math.max(1, total)) * 100}%`,
              }}
              aria-hidden
            />
          </div>
        ))}
      </div>
      <p className="px-more-l">
        <Link href="/method#levels">How levels work</Link>
      </p>
    </section>
  );
}

const date = (iso: string, o: Intl.DateTimeFormatOptions) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-IN", {
    ...o,
    timeZone: "UTC",
  });
const dayMonth = (iso: string) => date(iso, { day: "numeric", month: "short" });

/** "12 to 18 Dec", or "28 Nov to 4 Dec" across months */
const span = (a: string, b: string) =>
  `${a.slice(0, 7) === b.slice(0, 7) ? Number(a.slice(8)) : dayMonth(a)} to ${dayMonth(b)}`;

/** Who showed up this week: a column per day, a square per student. Names are in the feed card above it. */
export function WeekCard({ week }: { week: Week }) {
  const { days, active, before } = week;
  const busiest = Math.max(...days.map((d) => d.students));
  const pushed = `${active === 1 ? "student" : "students"} pushed code`;
  return (
    <section className="px-rcard" aria-labelledby="week-title">
      <h2 id="week-title" className="px-wkh">
        This week
        <small>{span(days[0]!.date, days.at(-1)!.date)}</small>
      </h2>
      {/* the count on the left, its change on the right, each over its own label */}
      <p className="px-wkq">
        <b>{active}</b>
        <span className="sr-only">{pushed}, </span>
        <Delta d={active - before} label={compared(week)} />
        <span aria-hidden>{pushed}</span>
        <small aria-hidden>vs last week</small>
      </p>
      <div className="px-wkd">
        <ol>
          {days.map((d) => {
            const { width, height, paths } = columnPaths(d.levels, busiest);
            return (
              <li key={d.date}>
                <span className="n" aria-hidden>
                  {d.students}
                </span>
                <svg
                  width={width}
                  height={height}
                  shapeRendering="crispEdges"
                  aria-hidden
                >
                  {paths.map(([l, path]) => (
                    <path key={l} d={path} fill={`var(--gh-${l})`} />
                  ))}
                </svg>
                <span className="d" aria-hidden>
                  {date(d.date, { weekday: "short" })}
                </span>
                {/* read out for every day; shown in the caption's place while a day is pointed at */}
                <span className="t">
                  {date(d.date, { weekday: "long" })}: {d.students}{" "}
                  {d.students === 1 ? "student" : "students"},{" "}
                  {d.contributions.toLocaleString("en-IN")}{" "}
                  {d.contributions === 1 ? "contribution" : "contributions"}
                </span>
              </li>
            );
          })}
        </ol>
        <p className="px-cap">
          Each square is a student who pushed that day. Darker means more.
        </p>
      </div>
    </section>
  );
}

/** The biggest climbs, wherever they started: the one list a newcomer can top. */
export function ClimbersCard({
  rows,
  cat = false,
}: {
  rows: Row[];
  /** the board's cat sleeps on this card */
  cat?: boolean;
}) {
  const c = climbers(rows);
  if (!c) return null;
  return (
    <section
      className={cn("px-rcard", cat && "has-cat")}
      aria-labelledby="climb-title"
    >
      {cat && <SleepingCat />}
      <h2 id="climb-title">Climbers {c.when}</h2>
      <p>The biggest moves up the board, from any level.</p>
      <ul className="px-climb">
        {c.rows.map((r) => (
          <li key={r.id}>
            <Avatar
              id={r.id}
              name={r.name}
              has={r.avatar}
              size={32}
              fluid
              className="px-av"
            />
            <div className="nm">
              <Link prefetch={false} href={`/u/${r.id}`}>
                {displayName(r.name)}
              </Link>
              <NameMarks claimed={r.claimed} level={r.level} still />
            </div>
            <span>
              <span className="px-sr">now </span>#{r.rank}
            </span>
            <Movement move={r.move} range={c.range} />
          </li>
        ))}
      </ul>
    </section>
  );
}

const DIFFICULTY = ["easy", "medium", "hard"] as const;

/** What the board has solved together: a square per few problems, easy at the foot and hard on top. */
export function SolvedCard({
  split,
  students,
  cat = false,
}: {
  /** easy, medium and hard solved, across the board */
  split: [number, number, number];
  students: number;
  /** the board's cat sleeps on this card */
  cat?: boolean;
}) {
  const total = split[0] + split[1] + split[2];
  // CSS shows the one that suits the card's width; a square means the same in both
  const piles = [pile(split), pile(split, PER_LINE_WIDE)];
  const unit = piles[0]!.unit;
  return (
    <section
      className={cn("px-rcard", cat && "has-cat")}
      aria-labelledby="solved-title"
    >
      {cat && <SleepingCat />}
      <h2 id="solved-title">{total.toLocaleString("en-IN")} problems</h2>
      <p className="px-wkl">
        Solved between the <Num>{students}</Num> students on this board.
      </p>
      {total > 0 && (
        <div className="px-lcs">
          {piles.map(({ width, height, paths }) => (
            <svg
              key={width}
              viewBox={`0 0 ${width} ${height}`}
              width={width}
              height={height}
              shapeRendering="crispEdges"
              aria-hidden
            >
              {DIFFICULTY.map((d, i) => (
                <path key={d} data-d={d} d={paths[i]} fill={`var(--lc-${d})`} />
              ))}
            </svg>
          ))}
          <ul>
            {DIFFICULTY.map((d, i) => (
              <li key={d} data-d={d}>
                <span>
                  <i style={{ background: `var(--lc-${d})` }} aria-hidden />
                  {d[0]!.toUpperCase() + d.slice(1)}
                </span>
                <b>{split[i]!.toLocaleString("en-IN")}</b>
              </li>
            ))}
          </ul>
          <p className="px-cap">
            Each square is {unit === 1 ? "one problem" : `${unit} problems`}.
          </p>
        </div>
      )}
    </section>
  );
}

/** For visitors who haven't claimed a profile. Signed-in owners see their own card instead (MeCard). */
export function ClaimCard() {
  if (!CLAIMS) return null;
  return (
    <section className="px-rcard" data-claim-card aria-labelledby="claim-title">
      <h2 id="claim-title">Is this you?</h2>
      <p>
        Claim your profile to set your year and department and link LeetCode.
        Your score doesn&apos;t change.
      </p>
    </section>
  );
}
