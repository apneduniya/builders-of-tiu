// Which tags a page asks about before it is served from the cache (ADR 0015), and where it asks.
import { getCloudflareContext } from "@opennextjs/cloudflare/cloudflare-context";
import {
  softTagFilter,
  withFilter,
} from "@opennextjs/cloudflare/overrides/tag-cache/tag-cache-filter";

type TagCache = ReturnType<typeof withFilter>;

/** Cloudflare's big data centres in western Europe. Marseille and Paris are the ones that answer many visitors from Asia. */
const WESTERN_EUROPE = new Set([
  "MRS",
  "CDG",
  "FRA",
  "AMS",
  "LHR",
  "MAD",
  "MXP",
]);

/**
 * The adapter asks the copy of the tags nearest the visitor, but it is the Worker that waits for the answer. Many visitors
 * in Asia are answered from Europe, and each of their pages waited for a trip to Asia and back. A save is written to every
 * copy whoever saves, so any of them can be asked. Set on the adapter's own object: it has private parts, which a wrapper
 * can't reach.
 */
export function askedNearTheWorker<T extends TagCache>(tagCache: T): T {
  // private in its types; the test notices if an upgrade renames it
  const adapter = tagCache as unknown as { getClosestRegion(): string };
  const nearTheVisitor = adapter.getClosestRegion;
  adapter.getClosestRegion = function () {
    const colo = getCloudflareContext().cf?.colo;
    return colo && WESTERN_EUROPE.has(colo)
      ? "weur"
      : nearTheVisitor.call(this);
  };
  return tagCache;
}

/**
 * Next marks every page with its address too (`_N_T_/u/alice`), and only revalidatePath ever sets those. We redraw by our
 * own tags (src/lib/release.ts), so asking about them found nothing, for half of the trips to the Durable Objects.
 */
export function ownTagsOnly(tagCache: TagCache): TagCache {
  const own = withFilter({ tagCache, filterFn: softTagFilter });
  return {
    ...own,
    name: tagCache.name,
    // the filter alone would drop the others without a word. The adapter logs this error and goes on, so ours are saved first
    async writeTags(tags) {
      await own.writeTags(tags);
      if (!tags.every(softTagFilter))
        throw new Error(
          "revalidatePath redraws nothing on this site: use revalidateTag with a tag from src/lib/release.ts",
        );
    },
  };
}

/**
 * newestPage (page-cache.ts) asks about a page, and then the adapter asks the same for its own check. The adapter remembers
 * the answer for the rest of the request, but not that there was none, so Durable Objects that were down were waited for once
 * more.
 */
export function askedOnce(tagCache: TagCache): TagCache {
  // the adapter's own notes for one request; none outside one
  type Notes = {
    getStore():
      | {
          requestCache: {
            getOrCreate(name: string): Map<string, Promise<boolean>>;
          };
        }
      | undefined;
  };
  const notes = () =>
    (globalThis as { __openNextAls?: Notes }).__openNextAls
      ?.getStore()
      ?.requestCache.getOrCreate("asked-once");
  return {
    ...tagCache,
    hasBeenRevalidated(tags, lastModified) {
      const asked = notes();
      const question = `${lastModified} ${tags}`;
      const answer =
        asked?.get(question) ?? tagCache.hasBeenRevalidated(tags, lastModified);
      asked?.set(question, answer);
      return answer;
    },
  };
}
