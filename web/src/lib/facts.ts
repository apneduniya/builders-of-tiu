import type { Person } from "./types";

export type Fact = { icon: string; n: string; text: string };

const count = (n: number, one: string, many = `${one}s`) =>
  n === 1 ? one : many;

/** Up to three things someone did, in words a first-year reads without knowing the scoring. Nothing at zero is listed. */
export function facts(p: Pick<Person, "gh" | "lc">): Fact[] {
  const s = p.gh?.stats;
  const out: Fact[] = [];
  if (s?.projects)
    out.push({
      icon: "projects",
      n: `${s.projects}`,
      text: `${count(s.projects, "project")} built`,
    });
  if (s?.outsidePRs)
    out.push({
      icon: "outside",
      n: `${s.outsidePRs}`,
      text: `${count(s.outsidePRs, "contribution")} to other people's projects`,
    });
  if (s?.activeWeeks)
    out.push({
      icon: "consistency",
      n: `${s.activeWeeks} of 52`,
      text: "weeks active this year",
    });
  return out;
}
