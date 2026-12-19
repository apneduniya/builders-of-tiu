import Link from "next/link";
import { PixelSprite } from "@/components/pixel/sprite";
import { Avatar } from "@/components/site/avatar";
import { CLAIMS } from "@/lib/claims";
import {
  LEVEL_BAND,
  LEVEL_NAME,
  LEVEL_ORDER,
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
  return (
    <section className="px-rcard stick" aria-labelledby="levels-title">
      <h2 id="levels-title">Where the {total} stand</h2>
      <p>Five levels. Everyone starts at Newcomer.</p>
      <div>
        {LEVEL_ORDER.map((l) => (
          <div key={l} className="px-lvrow">
            <PixelSprite name={LEVEL_SPRITE[l]} size={18} />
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
      <h2 id="week-title">This week</h2>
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
          Contributions, last {weekly.length} weeks. This week in green.
        </p>
      </figure>
      {top.length > 0 && (
        <figure className="px-fig">
          <p className="px-cap" style={{ margin: "0 0 4px" }}>
            Showed up most days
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
          Biggest movers show here from {moversFrom}.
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
      <h2 id="claim-title">Is this you?</h2>
      <p>
        Claim your profile to set your year and department and link LeetCode.
        Your score doesn&apos;t change.
      </p>
    </section>
  );
}
