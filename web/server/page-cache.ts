// Which copy of a drawn page is handed out, and what is kept at all (ADR 0015).
import { getCloudflareContext } from "@opennextjs/cloudflare/cloudflare-context";
import { withRegionalCache } from "@opennextjs/cloudflare/overrides/incremental-cache/regional-cache";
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

/** The page this visit found out of date in storage too. The shortcut in front and Next are built apart and share only this. */
const OLD = Symbol.for("builders-of-tiu.old-in-storage");
const visit = () =>
  getCloudflareContext() as unknown as {
    env: { NEWEST_PAGE?: string };
    [OLD]?: string;
  };

/**
 * Pages in storage, with a copy near the visitor. After a release that copy is the old page, even when the new one is
 * already drawn and stored. The adapter throws the copy away and leaves the rest to Next, which has to start before it finds
 * the new page. This looks in storage at once, so a page that is ready is answered without Next. One that isn't is noted for
 * this visit, so Next draws it without reading the old one again. The tags decide, here and once more in the adapter.
 *
 * The Worker secret NEWEST_PAGE=off turns it off, and so does anything that goes wrong here (docs/OPERATIONS.md).
 */
export function newestPage(storage: Cache, tagCache: TagCache): Cache {
  // under the copy nearby: a page that someone here finished in the meantime is still found
  const once: Cache = {
    name: storage.name,
    get: async (key, type) =>
      visit()[OLD] === key ? null : storage.get(key, type),
    set: (key, value, type) => storage.set(key, value, type),
    delete: (key) => storage.delete(key),
  };
  const cache = withRegionalCache(once, { mode: "long-lived" });

  type Page = { value?: object; lastModified?: number } | null;
  const isOld = async (page: Page) => {
    const { meta } = (page?.value ?? {}) as {
      meta?: { headers?: Record<string, unknown> };
    };
    const tags = meta?.headers?.["x-next-cache-tags"];
    return (
      typeof tags === "string" &&
      (await tagCache.hasBeenRevalidated(tags.split(","), page?.lastModified))
    );
  };

  return {
    name: cache.name,
    get: async (key, type) => {
      const first = await cache.get(key, type);
      try {
        if (visit().env.NEWEST_PAGE === "off") return first;
        if (!(await isOld(first))) return first;
        let page = first;
        // only the copy nearby says this
        if (first?.shouldBypassTagCache !== undefined) {
          // the adapter's own way to take the copy away, so the next look goes to storage
          await first.onTagCacheResult?.({
            hasBeenRevalidated: true,
            isStaleFromTag: false,
          });
          page = await cache.get(key, type);
          if (!page || !(await isOld(page))) return page;
        }
        visit()[OLD] = key;
        return page;
      } catch (e) {
        // the adapter checks what it gets, so an old page still isn't handed out
        console.error("newest page not looked for", key, e);
        return first;
      }
    },
    set: (key, value, type) => cache.set(key, value, type),
    delete: (key) => cache.delete(key),
  };
}
