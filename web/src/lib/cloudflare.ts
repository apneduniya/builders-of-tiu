import "server-only";
import type { D1Database, Fetcher, R2Bucket } from "@cloudflare/workers-types";
import { getCloudflareContext } from "@opennextjs/cloudflare";

/** What the pages need from Cloudflare (wrangler.live.jsonc). */
export type Bindings = {
  /** releases and pictures, written by the pipeline */
  DATA: R2Bucket;
  /** claims, joins and visits */
  DB: D1Database;
  ASSETS: Fetcher;
};

/** The bindings when this runs on Cloudflare; null in `next dev`, `next build` and the tests, which read files. */
export function bindings(): Bindings | null {
  try {
    const env = getCloudflareContext().env as unknown as Partial<Bindings>;
    return env.DATA && env.DB ? (env as Bindings) : null;
  } catch {
    return null;
  }
}
