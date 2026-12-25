import "server-only";
import type { R2Bucket } from "@cloudflare/workers-types";
import type { Feed } from "@pipeline/feed";
import type { Hackathons } from "@pipeline/hackathons";
import type { Project } from "@pipeline/projects";
import type { RepoStats } from "@pipeline/repo";
import { unstable_cache } from "next/cache";
import { cache } from "react";
import { bindings } from "./cloudflare";
import type { Snapshot } from "./types";

/**
 * Everything the pipeline works out, in one immutable file (ADR 0015). Ranks only make sense together, so they are
 * published together: a page is drawn from one release and never from a mix of two.
 */
export type Release = {
  /** names the release: its file is releases/<version>.json */
  version: string;
  snapshot: Snapshot;
  feed: Feed;
  projects: Record<string, Project>;
  hackathons: Hackathons | null;
  repo: RepoStats | null;
  /** old addresses of people who were taken off */
  removed: string[];
};

export const NO_FEED: Feed = {
  schema: 1,
  generatedAt: new Date(0).toISOString(),
  days: 30,
  events: [],
};

/** Marks the page being drawn, so revalidateTag(tag) redraws it. Only the mark is cached, never the data. */
export const drawnFrom = (tag: string) =>
  unstable_cache(async () => tag, ["drawn-from", tag], { tags: [tag] })();

/** Every page: a new release is live. */
export const RELEASE = "release";
/**
 * The lists a tab fetches on its own (rows, search, the feed's keys). They are kept by the tab and join a page that is already
 * new, so unlike pages they are never handed out while out of date.
 */
export const LISTS = "lists";
/** The two boards, where most open tabs are: redrawn before the tabs are told, so the first ask is answered with the new one. */
export const BOARDS = "boards";
/** One person's page: they changed something about themselves. */
export const ownerTag = (id: string) => `owner:${id}`;

// a release never changes, so one Worker keeps the last it read
let kept: { version: string; reading: Promise<Release> } | null = null;

async function read(bucket: R2Bucket, version: string): Promise<Release> {
  const o = await bucket.get(`releases/${version}.json`);
  if (!o) throw new Error(`release ${version} is missing`);
  return o.json<Release>();
}

async function live(bucket: R2Bucket): Promise<Release> {
  const now = await bucket.get("current.json");
  if (!now) throw new Error("no release has been published");
  const { version } = await now.json<{ version: string }>();
  if (kept?.version !== version) {
    const next = { version, reading: read(bucket, version) };
    kept = next;
    // a failed read is tried again by the next page, not remembered
    next.reading.catch(() => {
      if (kept === next) kept = null;
    });
  }
  return kept.reading;
}

/** The release to draw from: the live one on Cloudflare, the pipeline's own files everywhere else (dev, build, tests). */
export const release = cache(async (): Promise<Release> => {
  await drawnFrom(RELEASE);
  const env = bindings();
  const r = env
    ? await live(env.DATA)
    : await (await import("./release-files")).fromFiles();
  if (r.snapshot.schema !== 2)
    throw new Error(
      `snapshot schema ${String(r.snapshot.schema)} is not supported; rerun the pipeline`,
    );
  return r;
});
