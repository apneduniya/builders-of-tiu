import "server-only";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Project } from "@pipeline/projects";

// Pictures, stacks and links for project cards, written by pipeline/src/projects.ts beside the snapshot. A build
// without the file (the CI fixture) still works: cards then show the language and the GitHub link.
let cached: Record<string, Project> | null = null;
export function project(owner: string, repo: string): Project | null {
  // the file changes under a running dev server
  if (!cached || process.env.NODE_ENV === "development") {
    const file = process.env.SNAPSHOT_PATH
      ? join(dirname(process.env.SNAPSHOT_PATH), "projects.json")
      : join(process.cwd(), "..", "data", "public", "projects.json");
    cached = existsSync(file)
      ? (JSON.parse(readFileSync(file, "utf8")) as Record<string, Project>)
      : {};
  }
  return cached[`${owner}/${repo}`] ?? null;
}
