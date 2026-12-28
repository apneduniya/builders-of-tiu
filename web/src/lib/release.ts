import "server-only";
import type { R2Bucket } from "@cloudflare/workers-types";
import type { Feed } from "@pipeline/feed";
import type { Hackathons } from "@pipeline/hackathons";
import type { Project } from "@pipeline/projects";
import type { RepoStats } from "@pipeline/repo";
import type { Entry } from "@pipeline/submitted";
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
  /** what people added to /projects themselves (ADR 0018); missing before 28 Dec 2026 */
  added?: Entry[];
  /** old addresses of people who were taken off */
  removed: string[];
  /** what each person's page shows, as a short code that changes when it does (profile.ts); missing before 27 Dec 2026. By
   *  address, the same for the shared pages that are kept (shared-pages.ts); one that isn't here is drawn with every release */
  pages?: Record<string, string>;
};

export const NO_FEED: Feed = {
  schema: 1,
  generatedAt: new Date(0).toISOString(),
  days: 30,
  events: [],
};

/** Marks the page being drawn, so revalidateTag(tag) redraws it. The mark itself isn't stored on Cloudflare, and a cached
 *  `fetch` wouldn't be either (server/page-cache.ts). */
export const drawnFrom = (tag: string) =>
  unstable_cache(async () => tag, ["drawn-from", tag], { tags: [tag] })();

/** Every page and list but the kept ones below: a new release is live, and none is handed out as it was. */
export const RELEASE = "release";
/** What stands around every page (frame.ts). */
export const FRAME = "frame";
/** Everyone's own pages at once: too many of them changed to name, or nobody knows which. */
export const PROFILES = "profiles";
/** The shared pages that are kept until they change (shared-pages.ts), all at once: nobody knows which did. */
export const SHARED = "shared";
/** One of those pages, by its address: a release changed something on it. */
export const pageTag = (path: string) => `page:${path}`;
/** One person's own pages: something on them changed, in a release or because they changed it. */
export const ownerTag = (id: string) => `owner:${id}`;

// A release never changes, so one Worker keeps the last it read. On globalThis, because Next bundles this file once for pages
// and once for routes: each would keep a copy of its own, and a Worker may use 128 MB in all.
const worker = globalThis as typeof globalThis & {
  __release?: { version: string; reading: Promise<Release> } | null;
};

async function read(bucket: R2Bucket, version: string): Promise<Release> {
  const o = await bucket.get(`releases/${version}.json`);
  if (!o) throw new Error(`release ${version} is missing`);
  return o.json<Release>();
}

async function live(bucket: R2Bucket): Promise<Release> {
  const now = await bucket.get("current.json");
  if (!now) throw new Error("no release has been published");
  const { version } = await now.json<{ version: string }>();
  let kept = worker.__release;
  if (kept?.version !== version) {
    const next = { version, reading: read(bucket, version) };
    kept = worker.__release = next;
    // a failed read is tried again by the next page, not remembered
    next.reading.catch(() => {
      if (worker.__release === next) worker.__release = null;
    });
  }
  return kept.reading;
}

/** The release to draw from: the live one on Cloudflare, the pipeline's own files everywhere else (dev, build, tests).
 *  It doesn't mark the page, so whoever uses it says what redraws the page. That is data.ts; everyone else uses release(). */
export const latest = cache(async (): Promise<Release> => {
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

/** The same, for a page that is drawn again with every release. */
export async function release(): Promise<Release> {
  await drawnFrom(RELEASE);
  return latest();
}
