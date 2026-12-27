import { LANG } from "@pipeline/stack";
import { displayName, nf } from "./format";
import type { Person } from "./types";

/** Words, or a few words with the picture that stands before them: a language's logo, a score part's icon, LeetCode's mark. */
export type Bit =
  | string
  | { stack: string; text: string }
  | { part: "projects" | "outside"; text: string }
  | { mark: "leetcode"; text: string };

/** What pages are made of. They are named only for someone who has nothing else yet. */
const MARKUP = new Set(["HTML", "CSS", "SCSS"]);
/** Not languages: what a notebook runs is, but GitHub can't tell which. */
const NOT_A_LANGUAGE = new Set(["Jupyter Notebook", "EJS"]);

const list = (parts: Bit[][]): Bit[] =>
  parts.flatMap((p, i) => [
    ...(i === 0 ? [] : [i === parts.length - 1 ? " and " : ", "]),
    ...p,
  ]);

/** The languages with most of their code in, three at most. */
function languages(p: Pick<Person, "gh">): string[] {
  const known = (p.gh?.stats.languages ?? []).filter(
    (l) => LANG[l] && !NOT_A_LANGUAGE.has(l),
  );
  const code = known.filter((l) => !MARKUP.has(l));
  return (code.length ? code : known).slice(0, 3);
}

/**
 * Someone in one sentence, counted from their public work: "Riya Sample builds with TypeScript and Go, has made 12 projects
 * (4 live) and solved 320 LeetCode problems." Nothing at zero is said, and with nothing to say there is no sentence.
 */
export function summary(p: Pick<Person, "name" | "gh" | "lc">): Bit[] {
  const s = p.gh?.stats;
  const live = Number(
    p.gh?.parts
      .find((x) => x.key === "shipping")
      ?.detail.match(/^(\d+) projects? with a live link/)?.[1] ?? 0,
  );
  const did: Bit[][] = [];
  if (s?.projects)
    did.push([
      "made ",
      {
        part: "projects",
        text: `${nf.format(s.projects)} ${s.projects === 1 ? "project" : "projects"}`,
      },
      ...(live && live <= s.projects
        ? [s.projects === 1 ? " (live)" : ` (${nf.format(live)} live)`]
        : []),
    ]);
  if (s?.outsidePRs)
    did.push([
      "contributed ",
      {
        part: "outside",
        text: s.outsidePRs === 1 ? "once" : `${nf.format(s.outsidePRs)} times`,
      },
      " to other people’s projects",
    ]);
  const solved = p.lc?.solved.total ?? 0;
  if (solved >= 10)
    did.push([
      "solved ",
      { mark: "leetcode", text: `${nf.format(solved)} LeetCode problems` },
    ]);

  const uses = languages(p).map((l): Bit[] => [{ stack: LANG[l]!, text: l }]);
  const says: Bit[][] = [
    ...(uses.length ? [["builds with ", ...list(uses)] as Bit[]] : []),
    ...(did.length ? [["has ", ...list(did)] as Bit[]] : []),
  ];
  if (!says.length) return [];
  return [
    `${displayName(p.name)} `,
    ...says.flatMap((x, i) => [...(i ? [", and "] : []), ...x]),
    ".",
  ];
}

export const inText = (bits: Bit[]) =>
  bits.map((b) => (typeof b === "string" ? b : b.text)).join("");
