import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";
import { withRegionalCache } from "@opennextjs/cloudflare/overrides/incremental-cache/regional-cache";
import doQueue from "@opennextjs/cloudflare/overrides/queue/do-queue";
import doShardedTagCache from "@opennextjs/cloudflare/overrides/tag-cache/do-sharded-tag-cache";
import { pagesOnly } from "./server/page-cache";
import { askedNearTheWorker, ownTagsOnly } from "./server/tag-cache";

// Drawn pages are kept in R2; which are out of date is kept in Durable Objects, which also make sure one page is redrawn
// once however many people ask for it (https://opennext.js.org/cloudflare/caching).
export default {
  ...defineCloudflareConfig({
    // a copy near the visitor; the tags are still asked on every hit, so an out-of-date page is never served as fresh
    incrementalCache: pagesOnly(
      withRegionalCache(r2IncrementalCache, { mode: "long-lived" }),
    ),
    queue: doQueue,
    // kept in each part of the world, so a visitor in Kolkata doesn't wait for an answer from Europe
    tagCache: ownTagsOnly(
      askedNearTheWorker(
        doShardedTagCache({
          baseShardSize: 2,
          shardReplication: {
            numberOfSoftReplicas: 1,
            numberOfHardReplicas: 1,
            regionalReplication: { defaultRegion: "apac" },
          },
        }),
      ),
    ),
    // answers from the cache without starting Next
    enableCacheInterception: true,
  }),
  buildCommand: "bun run build",
};
