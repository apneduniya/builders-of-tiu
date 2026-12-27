import type { FeedEvent } from "@pipeline/feed";
import type { Level, Person } from "./types";

/** One feed event joined with the public bits of the person it belongs to. */
export type FeedItem = FeedEvent & {
  name: string;
  avatar: boolean;
  claimed: boolean;
  /** the level on their main board (GitHub, else LeetCode), shown beside the name */
  personLevel: Level | null;
  /** the board rank, to break ties between people on the same day */
  rank: number | null;
};

export const itemOf = (e: FeedEvent, p: Person): FeedItem => ({
  ...e,
  name: p.name,
  avatar: p.avatar,
  claimed: p.claimed,
  personLevel: (p.gh ?? p.lc)?.level ?? null,
  rank: p.gh?.rank ?? null,
});
