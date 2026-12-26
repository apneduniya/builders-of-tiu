import "server-only";
import type { Project } from "@pipeline/projects";
import { release } from "./release";

/** Pictures, stacks and links for project cards (pipeline/src/projects.ts). A repo it hasn't seen shows its language and
 *  the GitHub link. */
export async function projectsOf(
  owner: string,
): Promise<(repo: string) => Project | null> {
  const { projects } = await release();
  return (repo) => projects[`${owner}/${repo}`] ?? null;
}
