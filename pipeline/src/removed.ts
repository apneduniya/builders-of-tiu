// Pages that must stop opening: whoever is taken off the board leaves a link behind, in a browser or a README. Each of these
// addresses leads to the board (web/src/lib/release.ts, `removed`).
import type { Manual } from "./manual";

/** A login or `lc:username` from the private lists, as the id its page had (build.ts). */
const pageId = (key: string) => key.toLowerCase().replace(/[^a-z0-9-]/g, "-");

/** Every address of the people Adarsh took off by hand (`reject_tiu`, the suppress list) who aren't listed now. */
export function removedPaths(manual: Manual, suppress: string[], listed: Set<string>): string[] {
  const ids = new Set([...(manual.reject_tiu ?? []), ...suppress].map(pageId));
  return [...ids]
    .filter((id) => id && !listed.has(id))
    .sort()
    .flatMap((id) => [`/u/${id}`, `/u/${id}/`, `/avatars/${id}-96.webp`, `/avatars/${id}-160.webp`, `/avatars/${id}-256.webp`]);
}
