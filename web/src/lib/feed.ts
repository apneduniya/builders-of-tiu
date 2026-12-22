import "server-only";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Feed, FeedEvent, FeedKind } from "@pipeline/feed";
import { zeroCounts } from "@/features/activity/kinds";
import { people } from "./data";
import type { Level } from "./types";

export type { FeedKind };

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

// The pipeline writes data/public/activity.json next to the snapshot (pipeline/src/feed.ts). Older data has no feed.
let cached: Feed | null = null;
function feed(): Feed {
  if (!cached) {
    const file =
      process.env.ACTIVITY_PATH ??
      join(process.cwd(), "..", "data", "public", "activity.json");
    cached = existsSync(file)
      ? (JSON.parse(readFileSync(file, "utf8")) as Feed)
      : {
          schema: 1,
          generatedAt: new Date(0).toISOString(),
          days: 30,
          events: [],
        };
  }
  return cached;
}

export const feedGeneratedAt = () => feed().generatedAt;

function withPeople(events: FeedEvent[]): FeedItem[] {
  const byId = new Map(people().map((p) => [p.id, p]));
  return events.flatMap((e) => {
    const p = byId.get(e.person);
    return p
      ? [
          {
            ...e,
            name: p.name,
            avatar: p.avatar,
            claimed: p.claimed,
            personLevel: (p.gh ?? p.lc)?.level ?? null,
            rank: p.gh?.rank ?? null,
          },
        ]
      : [];
  });
}

/** The last 30 days: the feed, the side card, the profile strip. */
export const feedItems = (): FeedItem[] => withPeople(feed().events);

/** Every event that has a share page: the last 30 days plus the year-long archive behind them. */
export const shareableItems = (): FeedItem[] =>
  withPeople([...feed().events, ...(feed().archive ?? [])]);

export const feedEvent = (person: string, id: string) =>
  shareableItems().find((e) => e.person === person && e.id === id) ?? null;

/** Events for the side card: the top of /activity, claims included, at most one per person. */
export function feedHighlights(n: number): FeedItem[] {
  const seen = new Set<string>();
  const out: FeedItem[] = [];
  for (const e of feedItems()) {
    if (seen.has(e.person)) continue;
    seen.add(e.person);
    out.push(e);
    if (out.length === n) break;
  }
  return out;
}

export function feedCounts() {
  const c = zeroCounts();
  for (const e of feedItems()) c[e.kind] += e.count;
  return c;
}

export const feedDays = () => feed().days;

/** One person's events, newest first: the "Recently" strip on their profile. */
export const personFeed = (id: string, n: number) =>
  feedItems()
    .filter((e) => e.person === id)
    .slice(0, n);
