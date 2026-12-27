import "server-only";
import type { Project } from "@pipeline/projects";
import { people } from "./data";
import { type ProjectKind, projectIntro, projectPage } from "./project-pages";
import { release } from "./release";
import type { Person, Repo } from "./types";

export type Listed = {
  p: Person;
  repo: Repo;
  project: Project;
  page: string;
  kind: ProjectKind;
  does: string;
};

/** Every project with a page of its own that still runs, the most starred first, then by its maker's place on the board. */
export async function projectsWithPages(): Promise<Listed[]> {
  const { projects } = await release();
  return (await people())
    .flatMap((p) =>
      (p.gh?.repos ?? []).flatMap((repo) => {
        const project = projects[`${p.github}/${repo.name}`];
        const page = projectPage(p, repo, project);
        const intro = p.github && projectIntro(p.github, repo.name);
        return project?.live && page && intro
          ? [{ p, repo, project, page, ...intro }]
          : [];
      }),
    )
    .sort(
      (a, b) =>
        b.repo.stars - a.repo.stars ||
        (a.p.gh?.rank ?? 1e4) - (b.p.gh?.rank ?? 1e4) ||
        a.page.localeCompare(b.page),
    );
}
