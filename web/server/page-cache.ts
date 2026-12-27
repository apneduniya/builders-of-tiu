import type { withRegionalCache } from "@opennextjs/cloudflare/overrides/incremental-cache/regional-cache";

type Cache = Parameters<typeof withRegionalCache>[0];

/**
 * Keeps drawn pages, and nothing else. What Next would keep of a `fetch` or an `unstable_cache` is neither looked up nor
 * stored: here that is only the marks on a page (drawnFrom in src/lib/release.ts), whose value nobody reads. Next puts the
 * tags on the page before it looks, so a page is still drawn again when it should be.
 */
export const pagesOnly = (cache: Cache): Cache => ({
  // the adapter uploads the pages drawn at build time only to a cache whose name it knows
  name: cache.name,
  get: async (key, type) => (type === "fetch" ? null : cache.get(key, type)),
  set: async (key, value, type) => {
    if (type !== "fetch") await cache.set(key, value, type);
  },
  delete: (key) => cache.delete(key),
});
