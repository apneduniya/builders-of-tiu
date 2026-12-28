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

/**
 * What this visit knows of a page: from when the copy nearby is, or that storage only has an old one. The shortcut in front
 * and Next are built apart and share nothing but this.
 */
const SEEN = Symbol.for("builders-of-tiu.seen-pages");
const ONLY_OLD = Number.POSITIVE_INFINITY;
const visit = () =>
  getCloudflareContext() as unknown as {
    env: { NEWEST_PAGE?: string };
    [SEEN]?: Map<string, number>;
  };
const seen = () => {
  const here = visit();
  here[SEEN] ??= new Map();
  return here[SEEN];
};

/**
 * Pages in storage, with a copy near the visitor. After a release that copy is the old page, even when the new one is
 * already drawn and stored. The adapter throws the copy away and leaves the rest to Next, which has to start before it finds
 * the new page. This looks in storage at once, so a page that is ready is answered without Next.
 *
 * One that isn't ready is noted for this visit, so Next draws it without reading the old one again. Next's own look would
 * also have found a page someone finished in the meantime, so a finished page is put nearby at once, not after it is stored.
 *
 * The tags decide, here and once more in the adapter. An error is the adapter's to handle, as before: Next answers. The Worker
 * secret NEWEST_PAGE=off turns all of it off (docs/OPERATIONS.md).
 */
export function newestPage(storage: Cache, tagCache: TagCache): Cache {
  const on = () => {
    try {
      return visit().env.NEWEST_PAGE !== "off";
    } catch {
      return false;
    }
  };
  const isOld = async (page: { value?: object; lastModified?: number }) => {
    const { meta } = (page.value ?? {}) as {
      meta?: { headers?: Record<string, unknown> };
    };
    const tags = meta?.headers?.["x-next-cache-tags"];
    return (
      typeof tags === "string" &&
      (await tagCache.hasBeenRevalidated(tags.split(","), page.lastModified))
    );
  };

  const cache = withRegionalCache(
    {
      name: storage.name,
      async get(key, type) {
        if (!on()) return storage.get(key, type);
        const known = seen().get(key);
        if (known === ONLY_OLD) return null;
        const page = await storage.get(key, type);
        if (!page) return page;
        // the copy nearby was good and is being refreshed: storage may not have that page yet
        if (known !== undefined)
          return (page.lastModified ?? 0) < known ? null : page;
        if (!(await isOld(page))) return page;
        seen().set(key, ONLY_OLD);
        return null;
      },
      async set(key, value, type) {
        if (!on()) await storage.set(key, value, type);
      },
      delete: (key) => storage.delete(key),
    },
    { mode: "long-lived" },
  );

  return {
    name: cache.name,
    async get(key, type) {
      const page = await cache.get(key, type);
      // only the copy nearby says this
      if (page?.shouldBypassTagCache === undefined) return page;
      if (!on()) return page;
      if (!(await isOld(page))) {
        seen().set(key, page.lastModified ?? 0);
        return page;
      }
      // the adapter's own way to take the copy away, so the next look goes to storage
      await page.onTagCacheResult?.({
        hasBeenRevalidated: true,
        isStaleFromTag: false,
      });
      return cache.get(key, type);
    },
    async set(key, value, type) {
      await Promise.all([
        cache.set(key, value, type),
        on() && storage.set(key, value, type),
      ]);
    },
    delete: (key) => cache.delete(key),
  };
}
