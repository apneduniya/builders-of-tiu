import { expect, test } from "bun:test";
import type { Person } from "@/lib/types";
import { codingNumbers } from "./numbers";

const gh = (o: {
  rank?: number;
  live?: number;
  prs?: number;
  weeks?: number;
  langs?: string[];
}) =>
  ({
    gh: {
      rank: o.rank ?? null,
      parts: [
        {
          key: "shipping",
          detail: `${o.live ?? 0} ${o.live === 1 ? "project" : "projects"} with a live link`,
        },
      ],
      stats: {
        outsidePRs: o.prs ?? 0,
        activeWeeks: o.weeks ?? 0,
        languages: o.langs ?? [],
      },
    },
    lc: null,
  }) as unknown as Person;

test("counts people, not work, and languages only among those building now", () => {
  const n = codingNumbers([
    gh({ rank: 1, live: 3, prs: 12, weeks: 40, langs: ["TypeScript", "HTML"] }),
    gh({ rank: 2, live: 1, weeks: 26, langs: ["TypeScript", "Python"] }),
    gh({ prs: 1, langs: ["Rust"] }),
    {
      gh: null,
      lc: { solved: { total: 300 }, contests: 2 },
    } as unknown as Person,
    // from another college
    { ...gh({ rank: 3, live: 2, prs: 5, langs: ["Go"] }), elsewhere: true },
  ]);
  expect(n).toEqual({
    listed: 3,
    active: 2,
    shippers: 2,
    contributors: 2,
    prs: 13,
    halfYear: 2,
    leetcode: 1,
    solved300: 1,
    contests: 1,
    languages: [
      ["TypeScript", 2],
      ["Python", 1],
    ],
  });
});
