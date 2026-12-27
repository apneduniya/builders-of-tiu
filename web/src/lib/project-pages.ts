import type { Project } from "@pipeline/projects";
import { PROJECT_KINDS, type ProjectKind } from "@pipeline/submitted";
import { projectIntro, projectSlug } from "./picked";
import type { Person, Repo } from "./types";

export { PROJECT_KINDS, type ProjectKind };

export { projectIntro, projectSlug };

type Who = Pick<Person, "github" | "elsewhere">;

/** Whether we gave it a page: it was picked, and still has a picture and a description. */
export const isPicked = (
  p: Who,
  repo: Pick<Repo, "name" | "description">,
  project: Pick<Project, "shot"> | null | undefined,
): boolean =>
  !p.elsewhere &&
  !!p.github &&
  !!repo.description &&
  !!project?.shot &&
  !!projectIntro(p.github, repo.name);
