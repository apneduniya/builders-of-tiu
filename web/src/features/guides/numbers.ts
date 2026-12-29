import type { Person } from "@/lib/types";

/** What /coding-at-tiu says in numbers, all counted from the same public data as the boards (pure, tested). */
export function codingNumbers(
  everyone: Pick<Person, "gh" | "lc" | "elsewhere">[],
) {
  // some on the board study at another college (ADR 0013), and the page says it counts TIU
  const people = everyone.filter((p) => !p.elsewhere);
  const gh = people.flatMap((p) => (p.gh ? [p.gh] : []));
  const lc = people.flatMap((p) => (p.lc ? [p.lc] : []));
  const live = gh.map((g) =>
    Number(
      g.parts
        .find((x) => x.key === "shipping")
        ?.detail.match(/^(\d+) projects? with a live link/)?.[1] ?? 0,
    ),
  );
  const langs = new Map<string, number>();
  const active = gh.filter((g) => g.rank != null);
  for (const g of active)
    for (const l of new Set(g.stats.languages))
      langs.set(l, (langs.get(l) ?? 0) + 1);
  return {
    listed: gh.length,
    active: active.length,
    shippers: live.filter((n) => n > 0).length,
    contributors: gh.filter((g) => g.stats.outsidePRs > 0).length,
    prs: gh.reduce((n, g) => n + g.stats.outsidePRs, 0),
    halfYear: gh.filter((g) => g.stats.activeWeeks >= 26).length,
    leetcode: lc.length,
    solved300: lc.filter((l) => l.solved.total >= 300).length,
    contests: lc.filter((l) => l.contests > 0).length,
    languages: [...langs]
      .filter(([l]) => !MARKUP.has(l))
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 5),
  };
}
/** counted by GitHub as languages, but they don't say what someone programs in */
const MARKUP = new Set(["HTML", "CSS", "SCSS", "Jupyter Notebook"]);
