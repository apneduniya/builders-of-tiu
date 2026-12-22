// Feed kinds, in chip order, shared by the page, the filter and the early ?kind= script. The pipeline's
// FeedKind (pipeline/src/feed.ts) is the source; activity.css has one filter rule per kind.
import type { FeedKind } from "@pipeline/feed";

export const FEED_KINDS = [
  "pr",
  "shipped",
  "started",
  "level",
  "leetcode",
  "stars",
  "claimed",
] as const satisfies readonly FeedKind[];
export type Kind = (typeof FEED_KINDS)[number];

export const KIND_LABEL: Record<Kind, string> = {
  pr: "Merged PRs",
  shipped: "Shipped",
  started: "New projects",
  level: "Level ups",
  leetcode: "LeetCode",
  stars: "Stars",
  claimed: "Claimed",
};

export const KIND_EMPTY: Record<Kind, string> = {
  pr: "No PRs merged into other people's repos in the last 30 days.",
  shipped: "Nothing shipped with a live link in the last 30 days.",
  started: "No new projects in the last 30 days.",
  level: "Nobody reached a new level in the last 30 days.",
  leetcode: "No new LeetCode milestones in the last 30 days.",
  stars: "No repos reached a new star count in the last 30 days.",
  claimed: "Nobody claimed their profile in the last 30 days.",
};

export const zeroCounts = () =>
  Object.fromEntries(FEED_KINDS.map((k) => [k, 0])) as Record<Kind, number>;
