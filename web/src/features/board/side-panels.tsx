import Link from "next/link";
import { Avatar } from "@/components/site/avatar";
import { LEVEL_LABEL, LEVEL_ORDER, LEVEL_RANGE } from "@/lib/levels";
import type { Level, Person } from "@/lib/types";
import { cn } from "@/lib/utils";

const LEVEL_FILL: Record<Level, string> = {
  top: "bg-foreground",
  strong: "bg-foreground/65",
  builder: "bg-foreground/40",
  starting: "bg-foreground/22",
  newcomer: "bg-foreground/10",
};

export function LevelSplit({
  counts,
  total,
  title,
}: {
  counts: Partial<Record<Level, number>>;
  total: number;
  title: string;
}) {
  return (
    <section
      aria-labelledby="levels-title"
      className="rounded-2xl border border-border bg-card p-5 sm:p-6"
    >
      <div className="flex items-baseline justify-between gap-4">
        <h2 id="levels-title" className="font-semibold tracking-[-0.02em]">
          {title}
        </h2>
        <Link
          href="/method#levels"
          className="text-xs text-muted-foreground underline decoration-line-2 underline-offset-4 hover:text-foreground"
        >
          How levels work
        </Link>
      </div>
      <div
        role="img"
        aria-label={LEVEL_ORDER.map(
          (l) => `${LEVEL_LABEL[l]} ${counts[l] ?? 0}`,
        ).join(", ")}
        className="mt-5 flex h-3 gap-[3px]"
      >
        {LEVEL_ORDER.map((l) =>
          (counts[l] ?? 0) > 0 ? (
            <span
              key={l}
              className={cn("min-w-1.5 rounded-[3px]", LEVEL_FILL[l])}
              style={{ flexGrow: counts[l] }}
            />
          ) : null,
        )}
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4 sm:grid-cols-5">
        {LEVEL_ORDER.map((l) => (
          <div key={l}>
            <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <i
                aria-hidden
                className={cn("size-2 rounded-sm", LEVEL_FILL[l])}
              />
              {LEVEL_LABEL[l]}
            </dt>
            <dd className="mt-1 font-mono text-lg tabular-nums">
              {counts[l] ?? 0}
            </dd>
            <dd className="text-[11px] text-faint">
              {LEVEL_RANGE[l]} ·{" "}
              {total ? Math.round(((counts[l] ?? 0) / total) * 100) : 0}%
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** Who showed up this week: days with at least one contribution in the last 7, so steady work counts and
 *  one huge commit dump does not (PRODUCT principle 2). */
export function ActiveThisWeek({ people }: { people: Person[] }) {
  const top = people
    .filter((p) => p.status !== "graduate" && p.gh)
    .map((p) => {
      const week = p.gh!.stats.daily.slice(-7);
      return { p, days: week.filter((c) => c > 0).length, score: p.gh!.score };
    })
    .filter((x) => x.days > 0)
    .sort((a, b) => b.days - a.days || b.score - a.score)
    .slice(0, 5);
  return (
    <section
      aria-labelledby="active-title"
      className="rounded-2xl border border-border bg-card p-5 sm:p-6"
    >
      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
        <h2 id="active-title" className="font-semibold tracking-[-0.02em]">
          Showed up this week
        </h2>
        <span className="text-xs text-muted-foreground">
          Days with a GitHub contribution, last 7
        </span>
      </div>
      {top.length ? (
        <ol className="mt-3">
          {top.map(({ p, days }, i) => (
            <li
              key={p.id}
              className={cn(
                "relative flex items-center gap-3 py-2.5",
                i > 0 && "border-t border-border",
              )}
            >
              <Avatar id={p.id} name={p.name} has={p.avatar} size={32} />
              <Link
                prefetch={false}
                href={`/u/${p.id}`}
                className="min-h-6 min-w-0 flex-1 truncate text-sm leading-6 font-medium after:absolute after:inset-0 after:content-['']"
              >
                {p.name}
              </Link>
              <span className="flex items-center gap-2">
                <span aria-hidden className="flex gap-[2px]">
                  {Array.from({ length: 7 }, (_, d) => (
                    <i
                      // biome-ignore lint/suspicious/noArrayIndexKey: a fixed week of 7 days; the day index is the identity
                      key={d}
                      className={cn(
                        "h-3 w-1.5 rounded-[1px]",
                        d < days ? "bg-gh-3" : "bg-gh-0",
                      )}
                    />
                  ))}
                </span>
                <span className="w-14 text-right font-mono text-sm tabular-nums">
                  {days}
                  <span className="text-muted-foreground"> / 7</span>
                </span>
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">
          A quiet week so far.
        </p>
      )}
    </section>
  );
}
