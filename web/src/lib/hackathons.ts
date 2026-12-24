import "server-only";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Hackathon, Hackathons } from "@pipeline/hackathons";
import { snapshot } from "./data";

export type { Hackathon };

/** Hackathons that aren't over on the day this was built. The file sits beside the snapshot; without it, none. */
export function hackathons(): {
  events: Hackathon[];
  checkedAt: string | null;
} {
  const dir = process.env.SNAPSHOT_PATH
    ? dirname(process.env.SNAPSHOT_PATH)
    : join(process.cwd(), "..", "data", "public");
  const file = join(dir, "hackathons.json");
  if (!existsSync(file)) return { events: [], checkedAt: null };
  const { events, checkedAt } = JSON.parse(
    readFileSync(file, "utf8"),
  ) as Hackathons;
  const now = Date.parse(snapshot().generatedAt);
  return { events: events.filter((e) => Date.parse(e.ends) > now), checkedAt };
}
