import Link from "next/link";
import { PixelSprite } from "@/components/pixel/sprite";
import { Avatar } from "@/components/site/avatar";
import { CLAIMS } from "@/lib/claims";
import {
  LEVEL_BAND,
  LEVEL_NAME,
  LEVEL_ORDER,
  LEVEL_RAMP,
  LEVEL_SPRITE,
} from "@/lib/levels";
import type { Level, Person } from "@/lib/types";

/** Five levels as a ladder: what each means and how many people are on it. */
export function LevelsCard({
  counts,
  total,
}: {
  counts: Partial<Record<Level, number>>;
  total: number;
}) {
  const low = [...LEVEL_ORDER].reverse();
  return (
    <section className="px-rcard stick" aria-labelledby="levels-title">
      <h2 id="levels-title">where the {total} stand</h2>
      <p>five levels. everyone starts at newcomer.</p>
      <div className="px-lvbar" aria-hidden>
        {low.map((l) =>
          (counts[l] ?? 0) > 0 ? (
            <i
              key={l}
              style={{ flexGrow: counts[l], background: LEVEL_RAMP[l] }}
            />
          ) : null,
        )}
      </div>
      <div>
        {LEVEL_ORDER.map((l) => (
          <div key={l} className="px-lvrow">
            <PixelSprite name={LEVEL_SPRITE[l]} />
            <div>
              <b>
                <span
                  className="px-sw"
                  style={{ background: LEVEL_RAMP[l] }}
                  aria-hidden
                />
                {LEVEL_NAME[l]}
              </b>
              <small>{LEVEL_BAND[l]}</small>
            </div>
            <em>{counts[l] ?? 0}</em>
          </div>
        ))}
      </div>
      <p style={{ marginTop: 10 }}>
        <Link href="/method#levels">how levels work</Link>
      </p>
    </section>
  );
}

/** Who showed up this week (days with a contribution in the last 7) and the board's last 12 weeks. */
export function WeekCard({
  people,
  weekly,
  active,
  moversFrom,
}: {
  people: Person[];
  weekly: number[];
  active: number;
  moversFrom: string | null;
}) {
  const top = people
    .filter((p) => p.status !== "graduate" && p.gh)
    .map((p) => ({
      p,
      days: p.gh!.stats.daily.slice(-7).filter((c) => c > 0).length,
      week: p.gh!.stats.daily.slice(-7),
    }))
    .filter((x) => x.days > 0)
    .sort((a, b) => b.days - a.days || a.p.gh!.rank! - b.p.gh!.rank!)
    .slice(0, 5);
  const max = Math.max(1, ...weekly);
  return (
    <section className="px-rcard" aria-labelledby="week-title">
      <h2 id="week-title">this week</h2>
      <p>{active} people pushed code in the last 7 days.</p>
      <figure className="px-fig">
        <div
          className="px-wk"
          role="img"
          aria-label={`contributions per week for the last ${weekly.length} weeks; this week ${weekly.at(-1) ?? 0}`}
        >
          {weekly.map((v, i) => (
            <i
              // biome-ignore lint/suspicious/noArrayIndexKey: fixed-length weekly series
              key={i}
              className={i === weekly.length - 1 ? "hi" : undefined}
              style={{ height: `${(v / max) * 100}%` }}
            />
          ))}
        </div>
        <p className="px-cap">
          last {weekly.length} weeks, this week highlighted
        </p>
      </figure>
      {top.length > 0 && (
        <figure className="px-fig">
          <p className="px-cap" style={{ margin: "0 0 4px" }}>
            showed up most days this week
          </p>
          {top.map(({ p, days, week }) => (
            <Link key={p.id} href={`/u/${p.id}`} className="px-su">
              <Avatar
                id={p.id}
                name={p.name}
                has={p.avatar}
                size={28}
                className="px-av"
              />
              <div>
                <b>{p.name}</b>
                <span className="px-d7" aria-hidden>
                  {week.map((v, i) => (
                    // biome-ignore lint/suspicious/noArrayIndexKey: 7 fixed days
                    <i key={i} className={v ? "on" : undefined} />
                  ))}
                </span>
              </div>
              <span className="px-meta">{days}/7</span>
            </Link>
          ))}
        </figure>
      )}
      {moversFrom && (
        <p className="px-cap" style={{ marginTop: 12 }}>
          biggest movers show here from {moversFrom}.
        </p>
      )}
    </section>
  );
}

/** For visitors who haven't claimed a profile. Signed-in owners see their own card instead (MeCard). */
export function ClaimCard() {
  if (!CLAIMS) return null;
  return (
    <section className="px-rcard" data-claim-card aria-labelledby="claim-title">
      <h2 id="claim-title">is this you?</h2>
      <p>
        claim your profile to set your year and department and link leetcode.
        your score doesn&apos;t change.
      </p>
      <p className="px-cap" style={{ marginTop: 10 }}>
        find yourself on the board, open your profile and press claim.
      </p>
    </section>
  );
}
