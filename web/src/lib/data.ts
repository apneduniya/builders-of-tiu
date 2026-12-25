import "server-only";
import { cache } from "react";
import { type Week, weekOf } from "@/features/board/week";
import { claimIndexOf } from "./claim-index";
import { bindings } from "./cloudflare";
import { type Edit, withEdits } from "./edits";
import { drawnFrom, ownerTag, release } from "./release";
import type { BoardId, Person, Row, SearchEntry, Snapshot } from "./types";

/** The scores this page is drawn from (release.ts), with what owners have changed about themselves since (edits.ts). */
export const snapshot = cache(async (): Promise<Snapshot> => {
  const { snapshot: s } = await release();
  const env = bindings();
  if (!env) return s;
  const { results } = await env.DB.prepare(
    "SELECT person_id, class_of, dept, linkedin, pins, pin_cards FROM claims",
  ).all<Edit>();
  return { ...s, people: withEdits(s.people, results) };
});

/** When the data on the page was fetched. A republish of new code doesn't make it newer. */
export const dataAt = async () => {
  const s = await snapshot();
  return Date.parse(s.dataAt ?? s.generatedAt);
};

export const people = async () => (await snapshot()).people;
/** One person, for pages about them: redrawn on its own when they change something. */
export async function person(id: string) {
  await drawnFrom(ownerTag(id));
  return (await people()).find((p) => p.id === id) ?? null;
}

function toRow(p: Person, board: "gh" | "lc"): Row | null {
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

/** The board: everyone who holds a rank, in order. */
export const rows = async (board: BoardId): Promise<Row[]> =>
  (await everyone(board)).filter((r) => r.rank != null);

/** The board, then everyone resting (no rank), best score first. */
export async function everyone(board: BoardId): Promise<Row[]> {
  const key = board === "github" ? "gh" : "lc";
  return (await people())
    .flatMap((p) => toRow(p, key) ?? [])
    .sort(
      (a, b) =>
        (a.rank ?? Number.POSITIVE_INFINITY) -
          (b.rank ?? Number.POSITIVE_INFINITY) || b.score - a.score,
    );
}

/** The snapshot's last 7 days across everyone on GitHub, and how many were active the week before. */
export async function thisWeek(): Promise<Week> {
  const s = await snapshot();
  const stats = s.people.flatMap((p) => (p.gh ? [p.gh.stats] : []));
  const first = stats[0];
  const end = first
    ? Date.parse(first.calendarStart) + (first.calendar.length - 1) * 864e5
    : Date.parse(s.generatedAt);
  return weekOf(
    stats.map((s) => s.daily),
    new Date(end).toISOString().slice(0, 10),
  );
}

export async function searchIndex(): Promise<SearchEntry[]> {
  return (await people()).map((p) => ({
    id: p.id,
    name: p.name,
    github: p.github,
    leetcode: p.leetcode,
    avatar: p.avatar,
    claimed: p.claimed,
    gh: p.gh?.rank ?? null,
    lc: p.lc?.rank ?? null,
    bq: (p.gh ?? p.lc)?.bq ?? null,
    level: (p.gh ?? p.lc)?.level ?? null,
    year: p.year,
  }));
}

/** What the claim API and the settings page need (claim-index.ts). */
export const claimIndex = async () => claimIndexOf(await people());
