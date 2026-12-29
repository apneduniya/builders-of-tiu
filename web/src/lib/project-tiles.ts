import { PROJECT_KINDS, type Tag, tagKey } from "@pipeline/submitted";
import { type Listing, listingsOf } from "./listings";
import type { Release } from "./release";
import type { Level } from "./types";

/** A project as the gallery shows it, and nothing it doesn't: people's pages carry some too, and are redrawn when one changes. */
export type Tile = {
  page: `/u/${string}/p/${string}`;
  /** owner/name on GitHub */
  repo: string;
  name: string;
  does: string;
  kind: Tag["kind"];
  /** in its maker's own words, when it is none of ours */
  tag: string | null;
  /** its picture's address; null shows what it is built with */
  shot: string | null;
  stack: string[];
  by: {
    id: string;
    name: string;
    avatar: boolean;
    claimed: boolean;
    level: Level | null;
  };
};

/** A project its maker has just added leads the gallery for a week, or nobody would find it under the starred ones. */
const NEW = 7 * 86_400_000;

export const tileOf = ({
  page,
  full,
  title,
  does,
  kind,
  tag,
  shots,
  project,
  person: p,
}: Listing): Tile => ({
  page,
  repo: full,
  name: title,
  does,
  kind,
  tag,
  shot: shots[0] ?? null,
  stack: project.stack,
  by: {
    id: p.id,
    name: p.name,
    avatar: p.avatar,
    claimed: p.claimed,
    level: (p.gh ?? p.lc)?.level ?? null,
  },
});

/** Every project with a page of its own that still runs: new ones, then the most starred, then by its maker's place on the board. */
export function tilesOf(
  r: Pick<Release, "snapshot" | "projects" | "added">,
  all = listingsOf(r),
): Tile[] {
  const now = Date.parse(r.snapshot.generatedAt);
  const fresh = (l: Listing) =>
    l.added && now - Date.parse(l.added) < NEW ? Date.parse(l.added) : 0;
  return all
    .filter((l) => l.project.live)
    .sort(
      (a, b) =>
        fresh(b) - fresh(a) ||
        b.repo.stars - a.repo.stars ||
        (a.person.gh?.rank ?? 1e4) - (b.person.gh?.rank ?? 1e4) ||
        a.page.localeCompare(b.page),
    )
    .map(tileOf);
}

/** Where to go next from one: its maker's others, then more for the same thing, then the rest in the gallery's order. */
export function moreLike(page: string, all: Tile[], n = 3): Tile[] {
  const me = all.find((t) => t.page === page);
  const near = (t: Tile) =>
    !me ? 2 : t.by.id === me.by.id ? 0 : tagKey(t) === tagKey(me) ? 1 : 2;
  return all
    .filter((t) => t.page !== page)
    .map((t, i) => ({ t, i }))
    .sort((a, b) => near(a.t) - near(b.t) || a.i - b.i)
    .slice(0, n)
    .map((x) => x.t);
}

/** The tags these have, most used first, and ours before people's own when as many use them. */
export function tagsOf(all: Tile[]): (Tag & { n: number })[] {
  const by = new Map<string, Tag & { n: number }>();
  for (const { kind, tag } of all) {
    const it = by.get(tagKey({ kind, tag })) ?? { kind, tag, n: 0 };
    by.set(tagKey(it), { ...it, n: it.n + 1 });
  }
  const order: string[] = [...Object.keys(PROJECT_KINDS), "other"];
  return [...by.values()].sort(
    (a, b) => b.n - a.n || order.indexOf(a.kind) - order.indexOf(b.kind),
  );
}
