import type { Project } from "@pipeline/projects";
import {
  type Intro,
  PROJECT_KINDS,
  type ProjectKind,
} from "@pipeline/submitted";
import { projectIntro, projectSlug } from "./picked";
import type { Person, Repo } from "./types";

export { PROJECT_KINDS, type ProjectKind };

export { projectIntro, projectSlug };

type Who = Pick<Person, "github" | "elsewhere">;

/** What we say of a project that goes in without its maker: one we picked or one that passed (pick.ts), with a picture and words. */
export const introOf = (
  p: Who,
  repo: Pick<Repo, "name" | "description">,
  project: Pick<Project, "shot" | "about" | "intro"> | null | undefined,
): Intro | null =>
  !p.elsewhere &&
  p.github &&
  project?.shot &&
  (repo.description || project.about)
    ? (projectIntro(p.github, repo.name) ?? project.intro ?? null)
    : null;
