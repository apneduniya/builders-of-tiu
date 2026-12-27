// The boards' rows, worked out from the people of one release. Pure: the pages use it (data.ts), and so does the script that
// puts a release live (scripts/release.ts).
import type { BoardId, Person, Row } from "./types";

export function toRow(p: Person, on: BoardId): Row | null {
  const board = on === "github" ? "gh" : "lc";
  const b = p[board];
  if (!b) return null;
  return {
    id: p.id,
    name: p.name,
    github: p.github,
    leetcode: p.leetcode,
    linkedin: p.linkedin,
    website: p.website,
    avatar: p.avatar,
    claimed: p.claimed,
    year: p.year,
    dept: p.dept,
    rank: b.rank,
    score: b.score,
    bq: b.bq,
    level: b.level,
    move: b.move,
    // snapshots before 20 Dec 2026 say "N projects shipped with a live link" beside a larger Projects count
    why: b.whyRow.replace(
      /^(\d+) projects? shipped with a live link$/,
      (_, n) =>
        board === "gh" && p.gh!.stats.projects > Number(n)
          ? `${n} of ${p.gh!.stats.projects} projects are live`
          : `${n} live with a link`,
    ),
    parts: b.parts.map(({ key, label, points, max }) => ({
      key,
      label,
      points,
      max,
    })),
    a: board === "gh" ? p.gh!.stats.projects : p.lc!.solved.total,
    b: board === "gh" ? p.gh!.stats.outsidePRs : p.lc!.rating,
    activity:
      board === "gh"
        ? p.gh!.stats.daily
        : [p.lc!.solved.easy, p.lc!.solved.medium, p.lc!.solved.hard],
  };
}

/** Everyone on a board: those who hold a rank in order, then everyone resting (no rank), best score first. */
export const everyoneOn = (people: Person[], board: BoardId): Row[] =>
  people
    .flatMap((p) => toRow(p, board) ?? [])
    .sort(
      (a, b) =>
        (a.rank ?? Number.POSITIVE_INFINITY) -
          (b.rank ?? Number.POSITIVE_INFINITY) || b.score - a.score,
    );
