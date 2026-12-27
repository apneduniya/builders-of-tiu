// Which tags a page asks about before it is served from the cache (ADR 0015).
import {
  softTagFilter,
  withFilter,
} from "@opennextjs/cloudflare/overrides/tag-cache/tag-cache-filter";

type TagCache = ReturnType<typeof withFilter>;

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
