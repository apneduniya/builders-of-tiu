// Which copy of a drawn page is handed out, and what is kept at all (ADR 0015).
import type { withRegionalCache } from "@opennextjs/cloudflare/overrides/incremental-cache/regional-cache";
import type { ownTagsOnly } from "./tag-cache";

type Cache = Parameters<typeof withRegionalCache>[0];
type TagCache = ReturnType<typeof ownTagsOnly>;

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

/**
 * After a release the copy near a visitor is the old page, even when the new one is already drawn and stored. The adapter
 * throws that copy away and leaves the rest to Next, which has to start before it finds the new page. This looks for it at
 * once, so a page that is ready is answered without Next. One that isn't is still drawn, after one more look in storage.
 */
export const newestPage = (cache: Cache, tagCache: TagCache): Cache => ({
  name: cache.name,
  get: async (key, type) => {
    const page = await cache.get(key, type);
    // only the copy nearby says this. A page from storage has no newer one to look for
    if (page?.shouldBypassTagCache === undefined) return page;
    const meta = page.value && "meta" in page.value ? page.value.meta : null;
    const tags = meta?.headers?.["x-next-cache-tags"];
    // the adapter asks the same again for its own check, and gets the answer it remembers for this request
    if (
      typeof tags !== "string" ||
      !(await tagCache.hasBeenRevalidated(tags.split(","), page.lastModified))
    )
      return page;
    // the adapter's own way to take the copy away, so the next look goes to storage
    await page.onTagCacheResult?.({
      hasBeenRevalidated: true,
      isStaleFromTag: false,
    });
    return cache.get(key, type);
  },
  set: (key, value, type) => cache.set(key, value, type),
  delete: (key) => cache.delete(key),
});
