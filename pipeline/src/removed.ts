// Pages that must stop opening. Cloudflare Pages keeps a deleted file for up to a week in every city that served it, and
// clearing the cache doesn't touch that copy, so someone taken off the board would keep a working profile link. Redirects
// are matched before stored files: web/scripts/package.mjs sends each of these paths to the board.
import type { Manual } from "./manual";

/** A login or `lc:username` from the private lists, as the id its page had (build.ts). */
const pageId = (key: string) => key.toLowerCase().replace(/[^a-z0-9-]/g, "-");

/** Every address of the people Adarsh took off by hand (`reject_tiu`, the suppress list) who aren't listed now. */
export function removedPaths(manual: Manual, suppress: string[], listed: Set<string>): string[] {
  const ids = new Set([...(manual.reject_tiu ?? []), ...suppress].map(pageId));
  return [...ids]
    .filter((id) => id && !listed.has(id))
    .sort()
    .flatMap((id) => [`/u/${id}`, `/u/${id}/`, `/avatars/${id}-96.webp`, `/avatars/${id}-256.webp`]);
}
