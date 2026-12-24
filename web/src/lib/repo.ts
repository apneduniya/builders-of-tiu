import "server-only";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { RepoStats } from "@pipeline/repo";

/** The site's stars at the last sync, or null when nobody has counted (the button then only says "Star"). */
export function repoStars(): number | null {
  const dir = process.env.SNAPSHOT_PATH
    ? dirname(process.env.SNAPSHOT_PATH)
    : join(process.cwd(), "..", "data", "public");
  const file = join(dir, "repo.json");
  if (!existsSync(file)) return null;
  return (JSON.parse(readFileSync(file, "utf8")) as RepoStats).stars;
}
