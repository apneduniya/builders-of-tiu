import type { FeedEvent } from "@pipeline/feed";
import { displayName } from "./format";
import type { Level, Person } from "./types";

/** One feed event joined with the public bits of the person it belongs to. */
export type FeedItem = FeedEvent & {
  name: string;
  avatar: boolean;
  claimed: boolean;
  /** the level on their main board (GitHub, else LeetCode), shown beside the name */
  personLevel: Level | null;
};

export const itemOf = (e: FeedEvent, p: Person): FeedItem => ({
  ...e,
  name: displayName(p.name),
  avatar: p.avatar,
  claimed: p.claimed,
  personLevel: (p.gh ?? p.lc)?.level ?? null,
});
