// Which addresses Cloudflare may keep a copy of, and by which tags it is thrown away again (edge-cache.ts).
const PAGE =
  /^\/(?:(?:leetcode|activity|students|projects|hackathons|method|coding-at-tiu)\/|hackathons\/[\w-]+\/)?(?:opengraph-image\/?)?$/;
const LIST =
  /^\/(?:rows\/(?:github|leetcode)\/?|(?:search-index|claim-index|feed|feed-keys)\.json|activity\.xml)$/;
const PERSON =
  /^\/u\/([\w.-]{1,80})\/(?:badge\.png|(?:(p|e)\/[\w.-]+\/)?(?:opengraph-image\/?)?)$/;

/** What a page at this address is drawn from; null when it isn't one we keep. More than it needs is safe, less is not. */
export function tagsOf(path: string): string[] | null {
  if (PAGE.test(path) || LIST.test(path)) return ["release", "frame"];
  const [, id, part] = path.match(PERSON) ?? [];
  if (!id) return null;
  // an update (/e/) is drawn from the feed, so with each release
  return [
    `owner:${id}`,
    "profiles",
    "frame",
    ...(part === "e" ? ["release"] : []),
  ];
}
