import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { type Week, weekOf } from "@/features/board/week";
import type { BoardId, Person, Row, SearchEntry, Snapshot } from "./types";

// Read once per build. The pipeline validated this file against the shared zod schema before writing it.
let cached: Snapshot | null = null;
export function snapshot(): Snapshot {
  if (!cached) {
    const file =
      process.env.SNAPSHOT_PATH ??
      join(process.cwd(), "..", "data", "public", "snapshot.json");
    const s = JSON.parse(readFileSync(file, "utf8")) as Snapshot;
    if (s.schema !== 2)
      throw new Error(
        `snapshot schema ${String(s.schema)} is not supported; rerun the pipeline`,
      );
    cached = s;
  }
  return cached;
}

/** When the data on the page was fetched. A republish of new code doesn't make it newer. */
export const dataAt = () =>
  Date.parse(snapshot().dataAt ?? snapshot().generatedAt);

export const people = () => snapshot().people;
export const person = (id: string) => people().find((p) => p.id === id) ?? null;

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
export const rows = (board: BoardId): Row[] =>
  everyone(board).filter((r) => r.rank != null);

/** The board, then everyone resting (no rank), best score first. */
export function everyone(board: BoardId): Row[] {
  const key = board === "github" ? "gh" : "lc";
  return people()
    .flatMap((p) => toRow(p, key) ?? [])
    .sort(
      (a, b) =>
        (a.rank ?? Number.POSITIVE_INFINITY) -
          (b.rank ?? Number.POSITIVE_INFINITY) || b.score - a.score,
    );
}

/** The snapshot's last 7 days across everyone on GitHub, and how many were active the week before. */
export function thisWeek(): Week {
  const stats = people().flatMap((p) => (p.gh ? [p.gh.stats] : []));
  const first = stats[0];
  const end = first
    ? Date.parse(first.calendarStart) + (first.calendar.length - 1) * 864e5
    : Date.parse(snapshot().generatedAt);
  return weekOf(
    stats.map((s) => s.daily),
    new Date(end).toISOString().slice(0, 10),
  );
}

export function searchIndex(): SearchEntry[] {
  return people().map((p) => ({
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

/** What the claim API needs to match a GitHub sign-in to a profile (public data only). */
export function claimIndex() {
  const byNode: Record<string, string> = {};
  const list: Record<
    string,
    {
      name: string;
      github: string | null;
      leetcode: string | null;
      website: string | null;
      avatar: boolean;
      rank: number | null;
      claimed: boolean;
      privateWeeks: number;
      verifiedWeeks: number;
    }
  > = {};
  for (const p of people()) {
    if (p.ghId) byNode[p.ghId] = p.id;
    const detail =
      p.gh?.parts.find((x) => x.key === "consistency")?.detail ?? "";
    list[p.id] = {
      name: p.name,
      github: p.github,
      leetcode: p.leetcode,
      website: p.website,
      avatar: p.avatar,
      rank: p.gh?.rank ?? null,
      claimed: p.claimed,
      privateWeeks: Number(
        detail.match(/(\d+) more weeks? with only private/)?.[1] ?? 0,
      ),
      verifiedWeeks: Number(
        detail.match(/(\d+) verified private weeks?/)?.[1] ?? 0,
      ),
    };
  }
  return { byNode, people: list };
}
