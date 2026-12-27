// The projects with a page of their own: the ones we picked (project-pages.ts) and the ones people added (ADR 0018).
import type { Project } from "@pipeline/projects";
import { stackOf } from "@pipeline/stack";
import { type Entry, isOff, type Role } from "@pipeline/submitted";
import {
  isPicked,
  type ProjectKind,
  projectIntro,
  projectSlug,
} from "./project-pages";
import type { Release } from "./release";
import type { Person, Repo } from "./types";

export type Listing = {
  person: Person;
  page: `/u/${string}/p/${string}`;
  slug: string;
  /** owner/name on GitHub; the owner can be an organisation or a teammate */
  full: string;
  title: string;
  does: string;
  kind: ProjectKind;
  repo: Pick<Repo, "name" | "description" | "stars" | "lang" | "commits">;
  project: Omit<Project, "checkedAt">;
  /** its pictures as addresses, the leading one first; none until one is taken */
  shots: string[];
  looking: Role[];
  /** when its maker added it, for one they did */
  added: string | null;
};

export function listingsOf({
  snapshot,
  projects,
  added = [],
}: Pick<Release, "snapshot" | "projects" | "added">): Listing[] {
  const said = new Map(added.map((e) => [e.repo.toLowerCase(), e]));
  const by = new Map<string, Entry[]>();
  for (const e of added) by.set(e.person, [...(by.get(e.person) ?? []), e]);
  const known = new Map(
    Object.entries(projects).map(([k, p]) => [k.toLowerCase(), p]),
  );

  return snapshot.people.flatMap((person): Listing[] => {
    if (person.elsewhere) return [];
    const repos = person.gh?.repos ?? [];
    const taken = new Set<string>();
    /** two of theirs can share a name, one of them an organisation's */
    const place = (full: string) => {
      const [owner, name] = full.split("/") as [string, string];
      const plain = projectSlug(name) || "project";
      const slug = taken.has(plain) ? projectSlug(`${owner}-${name}`) : plain;
      taken.add(slug);
      return { slug, page: `/u/${person.id}/p/${slug}` as const };
    };
    const picked = repos.flatMap((repo): Listing[] => {
      const full = `${person.github}/${repo.name}`;
      const project = projects[full];
      const intro = person.github && projectIntro(person.github, repo.name);
      if (said.has(full.toLowerCase()) || !project || !intro) return [];
      if (!isPicked(person, repo, project)) return [];
      return [
        {
          person,
          ...place(full),
          full,
          title: repo.name,
          ...intro,
          repo,
          project,
          shots: [`/projects/${project.shot}`],
          looking: [],
          added: null,
        },
      ];
    });
    const own = (by.get(person.id) ?? []).flatMap((e): Listing[] => {
      if (isOff(e)) return [];
      const name = e.repo.split("/")[1]!;
      const seen = known.get(e.repo.toLowerCase());
      const shown = repos.find(
        (r) =>
          `${person.github}/${r.name}`.toLowerCase() === e.repo.toLowerCase(),
      );
      // what the pipeline found at this very address wins: it may have closed since, or be one Google warns about
      const looked = seen && seen.asked === e.live;
      const shot = looked ? seen.shot : null;
      return [
        {
          person,
          ...place(e.repo),
          full: e.repo,
          title: e.name,
          does: e.does,
          kind: e.kind,
          repo: {
            name,
            description: shown?.description ?? null,
            stars: Math.max(e.stars, shown?.stars ?? 0),
            lang: e.lang,
            commits: shown?.commits ?? 0,
          },
          project: {
            stack: seen?.stack.length ? seen.stack : stackOf({}, [], e.lang),
            shot,
            shotOf: looked ? seen.shotOf : null,
            live: looked ? seen.live : e.live,
            demo: e.demo ?? seen?.demo ?? null,
            about: e.about ?? seen?.about,
            contributors: seen?.contributors,
          },
          shots: e.shots.length
            ? e.shots.map((s) => `/uploads/${s}`)
            : shot
              ? [`/projects/${shot}`]
              : [],
          looking: e.looking,
          added: e.added,
        },
      ];
    });
    return [...picked, ...own];
  });
}
