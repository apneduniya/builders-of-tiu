import "server-only";
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { withIntros } from "@pipeline/submitted";
import { stampsOf } from "./profile";
import { NO_FEED, type Release } from "./release";
import { sharedStampsOf } from "./shared-pages";
import type { Snapshot } from "./types";

// Off Cloudflare, a release is read straight from the pipeline's files. turbopackIgnore: they are data, not part of the
// server's code, and tracing them would pack every student's photo into the Worker.
const dir = () =>
  process.env.SNAPSHOT_PATH
    ? dirname(process.env.SNAPSHOT_PATH)
    : join(/* turbopackIgnore: true */ process.cwd(), "..", "data", "public");

/** What people added and what pick.ts let in are kept beside the private files, though /projects shows them. Made-up data has
 *  everything in one folder. */
const listOf = (file: string) =>
  process.env.SNAPSHOT_PATH
    ? join(/* turbopackIgnore: true */ dir(), file)
    : join(/* turbopackIgnore: true */ dir(), "..", "private", file);

function read<T>(file: string): T | null {
  return existsSync(/* turbopackIgnore: true */ file)
    ? (JSON.parse(readFileSync(/* turbopackIgnore: true */ file, "utf8")) as T)
    : null;
}

let kept: Release | null = null;
let keptAt = 0;

export async function fromFiles(): Promise<Release> {
  const main = process.env.SNAPSHOT_PATH ?? join(dir(), "snapshot.json");
  // the file changes under a running dev server
  const at = statSync(/* turbopackIgnore: true */ main).mtimeMs;
  if (kept && keptAt === at) return kept;
  const snapshot = read<Snapshot>(main)!;
  const feed =
    read<Release["feed"]>(
      process.env.ACTIVITY_PATH ?? join(dir(), "activity.json"),
    ) ?? NO_FEED;
  const projects: Release["projects"] = withIntros(
    read<Release["projects"]>(join(dir(), "projects.json")) ?? {},
    read(listOf("picks.json")) ?? {},
  );
  const added: Release["added"] = read(listOf("submitted.json")) ?? [];
  const hackathons: Release["hackathons"] = read(
    join(dir(), "hackathons.json"),
  );
  keptAt = at;
  kept = {
    version: `${snapshot.generatedAt}|${feed.generatedAt}`,
    snapshot,
    feed,
    projects,
    hackathons,
    repo: read(join(dir(), "repo.json")),
    added,
    removed: [],
    pages: {
      ...stampsOf({ snapshot, feed, projects, added }),
      ...sharedStampsOf({ snapshot, hackathons }),
    },
  };
  return kept;
}
