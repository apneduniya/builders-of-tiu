import { type ProjectKind, projectIntro, projectPage } from "./project-pages";
import type { Release } from "./release";
import type { Level } from "./types";

/** A project as the gallery shows it, and nothing it doesn't: people's pages carry some too, and are redrawn when one changes. */
export type Tile = {
  page: `/u/${string}/p/${string}`;
  name: string;
  does: string;
  kind: ProjectKind;
  shot: string;
  by: {
    id: string;
    name: string;
    avatar: boolean;
    claimed: boolean;
    level: Level | null;
  };
};

/** Every project with a page of its own that still runs, the most starred first, then by its maker's place on the board. */
export function tilesOf({
  snapshot,
  projects,
}: Pick<Release, "snapshot" | "projects">): Tile[] {
  return snapshot.people
    .flatMap((p) =>
      (p.gh?.repos ?? []).flatMap((repo) => {
        const project = projects[`${p.github}/${repo.name}`];
        const page = projectPage(p, repo, project);
        const intro = p.github && projectIntro(p.github, repo.name);
        if (!project?.live || !project.shot || !page || !intro) return [];
        const by = {
          id: p.id,
          name: p.name,
          avatar: p.avatar,
          claimed: p.claimed,
          level: (p.gh ?? p.lc)?.level ?? null,
        };
        const tile: Tile = {
          page,
          name: repo.name,
          ...intro,
          shot: project.shot,
          by,
        };
        return [{ tile, stars: repo.stars, rank: p.gh?.rank ?? 1e4 }];
      }),
    )
    .sort(
      (a, b) =>
        b.stars - a.stars ||
        a.rank - b.rank ||
        a.tile.page.localeCompare(b.tile.page),
    )
    .map((x) => x.tile);
}

/** Where to go next from one: its maker's others, then more for the same thing, then the most starred. */
export function moreLike(page: string, all: Tile[], n = 3): Tile[] {
  const me = all.find((t) => t.page === page);
  const near = (t: Tile) =>
    t.by.id === me?.by.id ? 0 : t.kind === me?.kind ? 1 : 2;
  return all
    .filter((t) => t.page !== page)
    .map((t, i) => ({ t, i }))
    .sort((a, b) => near(a.t) - near(b.t) || a.i - b.i)
    .slice(0, n)
    .map((x) => x.t);
}
