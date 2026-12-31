import type { FeedEvent } from "@pipeline/feed";
import { displayName } from "./format";
import type { Listing } from "./listings";
import type { Level, Person } from "./types";

/** One feed event joined with the public bits of the person it belongs to. */
export type FeedItem = FeedEvent & {
  name: string;
  avatar: boolean;
  claimed: boolean;
  /** the level on their main board (GitHub, else LeetCode), shown beside the name */
  personLevel: Level | null;
  /** the project's own page here, when it has one */
  page?: Listing["page"];
};

/** Work on their own repository, so not a pull request into someone else's. */
const pageOf = (e: FeedEvent, theirs: Listing[]) =>
  e.kind === "pr" || !e.repo
    ? undefined
    : theirs.find((l) => l.full.toLowerCase() === e.repo?.toLowerCase())?.page;

/** `theirs`: this person's projects with a page. */
export const itemOf = (
  e: FeedEvent,
  p: Person,
  theirs: Listing[] = [],
): FeedItem => ({
  ...e,
  name: displayName(p.name),
  avatar: p.avatar,
  claimed: p.claimed,
  personLevel: (p.gh ?? p.lc)?.level ?? null,
  page: pageOf(e, theirs),
});
