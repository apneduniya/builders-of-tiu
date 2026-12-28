import { join } from "node:path";

/** What everyone's own page shows in the live release: written by release.ts, read by the next one and by ready.ts. */
export type Kept = {
  version: string;
  /** id -> the code of their page (src/lib/profile.ts) */
  pages: Record<string, string>;
  /** the same for the shared pages that are kept, by address (src/lib/shared-pages.ts); missing when nobody could say */
  shared?: Record<string, string>;
  /** the shared pages to have drawn once more with the next release (sharedNews) */
  late?: string[];
  /** the code of what stands around every page (src/lib/frame.ts) */
  frame: string;
  /** the release that last put every page out of date */
  all: string;
};

/**
 * Which shared pages a release has to name: those whose code isn't what it was in the live one. Null when that can't be said,
 * and then all of them are drawn again.
 *
 * Whoever opened a page in the very second of the switch can have had it drawn from the release before, and kept as new. So
 * what a release changes is named once more by the next one, which is how long that lasted when each release drew them all.
 */
export function sharedNews(
  now: Record<string, string> | undefined,
  frame: string,
  before: Kept | null,
): { pages: string[] | null; late: string[] } {
  const all = Object.keys(now ?? {});
  if (!now || !before?.shared) return { pages: null, late: all };
  const was = before.shared;
  const changed = [...new Set([...all, ...Object.keys(was)])].filter(
    (path) => now[path] !== was[path],
  );
  return {
    pages: [...new Set([...changed, ...(before.late ?? all)])],
    late: frame === before.frame ? changed : all,
  };
}

export const keptFile = (data: string, bucket: string) =>
  join(data, "..", "cache", `pages-${bucket}.json`);
