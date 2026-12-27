import { expect, test } from "bun:test";
import { inText, summary } from "./summary";
import type { Person } from "./types";

const who = (
  o: Partial<{
    languages: string[];
    projects: number;
    live: number;
    outsidePRs: number;
    solved: number;
  }>,
) =>
  ({
    name: "RIYA SAMPLE",
    gh: {
      stats: { languages: [], projects: 0, outsidePRs: 0, ...o },
      parts: [
        {
          key: "shipping",
          detail: o.live
            ? `${o.live} projects with a live link`
            : "no project with a live link yet",
        },
      ],
    },
    lc: o.solved ? { solved: { total: o.solved } } : null,
  }) as unknown as Person;
const say = (o: Parameters<typeof who>[0]) => inText(summary(who(o)));

test("one sentence from what is counted", () => {
  expect(
    say({
      languages: [
        "Jupyter Notebook",
        "HTML",
        "TypeScript",
        "Go",
        "Python",
        "C",
      ],
      projects: 12,
      live: 4,
      outsidePRs: 2,
      solved: 1320,
    }),
  ).toBe(
    "Riya Sample builds with TypeScript, Go and Python, and has made 12 projects (4 live), contributed 2 times to other people’s projects and solved 1,320 LeetCode problems.",
  );
});

test("leaves out what there is none of", () => {
  expect(say({ languages: ["HTML", "CSS"], projects: 1 })).toBe(
    "Riya Sample builds with HTML and CSS, and has made 1 project.",
  );
  expect(say({ outsidePRs: 1 })).toBe(
    "Riya Sample has contributed once to other people’s projects.",
  );
  expect(say({ solved: 3 })).toBe("");
  expect(summary({ name: "x", gh: null, lc: null })).toEqual([]);
});

test("a language, the projects and LeetCode carry their pictures", () => {
  const bits = summary(who({ languages: ["C++"], projects: 2, solved: 50 }));
  expect(bits).toContainEqual({ stack: "cplusplus", text: "C++" });
  expect(bits).toContainEqual({ part: "projects", text: "2 projects" });
  expect(bits).toContainEqual({
    mark: "leetcode",
    text: "50 LeetCode problems",
  });
});
