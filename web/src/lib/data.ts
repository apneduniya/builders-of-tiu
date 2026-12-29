import "server-only";
import { type ProjectRow, readEntry } from "@pipeline/project-schema";
import { cache } from "react";
import { aligned, type Week, weekOf } from "@/features/board/week";
import { claimIndexOf } from "./claim-index";
import { bindings } from "./cloudflare";
import { type Edit, withEdits } from "./edits";
import { frameOf } from "./frame";
import { type Profile, profilesOf } from "./profile";
import {
  drawnFrom,
  FRAME,
  latest,
  ownerTag,
  PROFILES,
  pageTag,
  RELEASE,
  type Release,
  SHARED,
} from "./release";
import { everyoneOn } from "./rows";
import { hackathonOf, hackathonPath, SHOWN } from "./shared-pages";
import type { Drawn } from "./store";
import type { BoardId, Row, SearchEntry, Snapshot } from "./types";

/** The live release, with what owners have changed about themselves since (edits.ts). */
const edited = cache(async (): Promise<Release> => {
  const r = await latest();
  const env = bindings();
  if (!env) return r;
  const [{ results }, own] = await Promise.all([
    env.DB.prepare(
      "SELECT github_id, class_of, dept, linkedin, pins, pin_cards FROM claims",
    ).all<Edit>(),
    env.DB.prepare(
      "SELECT repo, github_id, person_id, data, off, added_at FROM projects ORDER BY added_at, repo",
    ).all<ProjectRow>(),
  ]);
  const { byNode } = claimIndexOf(r.snapshot.people);
  return {
    ...r,
    // all of them: one taken down since the release is gone at once too
    added: own.results.flatMap((row) => readEntry(row, byNode)),
    snapshot: { ...r.snapshot, people: withEdits(r.snapshot.people, results) },
  };
});

/** Everything as it is now. It doesn't mark the page: whoever uses it says what redraws it. */
export const current = () => edited();

/** The scores a page is drawn from: it is drawn again with every release. */
export async function snapshot(): Promise<Snapshot> {
  await drawnFrom(RELEASE);
  return (await edited()).snapshot;
}

/** When the board last changed: the time of its release. New code doesn't make it newer. */
export const updatedAt = async () => Date.parse((await snapshot()).generatedAt);

export const people = async () => (await snapshot()).people;

/**
 * Everything one person's pages show (profile.ts), or null when nobody has that id. These pages stay as they are when a
 * release changes nothing on them, and most releases change a handful. So nothing on them may come from anywhere else
 * here: it would be left behind.
 */
export const profile = cache(
  async (
    id: string,
  ): Promise<(Profile & { drawn: Drawn; at: string }) | null> => {
    await Promise.all([drawnFrom(PROFILES), drawnFrom(ownerTag(id))]);
    const r = await edited();
    const it = profilesOf(r)(id);
    return (
      it && {
        ...it,
        /** when the release was made: what is shown was true then, and still is */
        at: r.snapshot.generatedAt,
        drawn: { version: r.version, id, stamp: r.pages?.[id] ?? "" },
      }
    );
  },
);

/** One person, for pages that are about nothing else. */
export const person = async (id: string) => (await profile(id))?.p ?? null;

/**
 * What one of the shared pages shows that are kept until it changes (shared-pages.ts). Nothing else from a release may be on
 * them: it would be left behind. Owners' changes aren't in it, so a save has nothing to redraw here. A release that doesn't
 * know the page, or was made before there were codes, has it drawn again with the next one, like any other page.
 */
async function keptPage<T>(path: string, shows: (r: Release) => T) {
  const r = await latest();
  const stamp = r.pages?.[path];
  await Promise.all(
    (stamp ? [SHARED, pageTag(path)] : [RELEASE]).map(drawnFrom),
  );
  const drawn: Drawn = stamp
    ? { version: r.version, id: path, stamp }
    : { version: r.version };
  return { shown: shows(r), at: r.snapshot.generatedAt, drawn };
}
export const shared = <P extends keyof typeof SHOWN>(path: P) =>
  keptPage(path, SHOWN[path]);
/** One hackathon's page and its share image; `shown` is null when nobody listed it. */
export const hackathon = (slug: string) =>
  keptPage(hackathonPath(slug), (r) => hackathonOf(r, slug));

/** Someone who was taken off: their old links lead to the board (pipeline/src/removed.ts). */
export const wasRemoved = async (path: string) =>
  (await latest()).removed.includes(path);

/** What stands around every page (frame.ts). */
export const frame = cache(async () => {
  await drawnFrom(FRAME);
  return frameOf(await latest());
});

/** Which release a page that is drawn again with each one came from (components/site/drawn.tsx). */
export async function drawnNow(): Promise<Drawn> {
  await drawnFrom(RELEASE);
  return { version: (await latest()).version };
}

/** The board: everyone who holds a rank, in order. */
export const rows = async (board: BoardId): Promise<Row[]> =>
  (await everyone(board)).filter((r) => r.rank != null);

/** The board, then everyone resting (no rank), best score first. */
export const everyone = async (board: BoardId): Promise<Row[]> =>
  everyoneOn(await people(), board);

/** The snapshot's last 7 days across everyone on GitHub, and how many were active the week before. */
export async function thisWeek(): Promise<Week> {
  const s = await snapshot();
  const all = aligned(
    s.people.flatMap(({ gh }) => {
      if (!gh) return [];
      const { daily, calendar, calendarStart } = gh.stats;
      const last = Date.parse(calendarStart) + (calendar.length - 1) * 864e5;
      return [{ daily, end: new Date(last).toISOString().slice(0, 10) }];
    }),
  );
  return weekOf(all?.daily ?? [], all?.end ?? s.generatedAt.slice(0, 10));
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
