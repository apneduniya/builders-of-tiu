import "server-only";
import type { Feed, FeedEvent, FeedKind } from "@pipeline/feed";
import { zeroCounts } from "@/features/activity/kinds";
import { people } from "./data";
import { type FeedItem, itemOf } from "./feed-item";
import { release } from "./release";

export type { FeedItem, FeedKind };

const feed = async (): Promise<Feed> => (await release()).feed;

async function withPeople(events: FeedEvent[]): Promise<FeedItem[]> {
  const byId = new Map((await people()).map((p) => [p.id, p]));
  return events.flatMap((e) => {
    const p = byId.get(e.person);
    return p ? [itemOf(e, p)] : [];
  });
}

/** The last 30 days: the feed, the side card, the profile strip. */
export const feedItems = async () => withPeople((await feed()).events);

/** Every event that has a share page: the last 30 days plus the year-long archive behind them. */
export const shareableItems = async () => {
  const f = await feed();
  return withPeople([...f.events, ...(f.archive ?? [])]);
};

export const feedEvent = async (person: string, id: string) =>
  (await shareableItems()).find((e) => e.person === person && e.id === id) ??
  null;

/** Events for the side card: the top of /activity, claims included, at most one per person. */
export async function feedHighlights(n: number): Promise<FeedItem[]> {
  const seen = new Set<string>();
  const out: FeedItem[] = [];
  for (const e of await feedItems()) {
    if (seen.has(e.person)) continue;
    seen.add(e.person);
    out.push(e);
    if (out.length === n) break;
  }
  return out;
}

export async function feedCounts() {
  const c = zeroCounts();
  for (const e of await feedItems()) c[e.kind] += e.count;
  return c;
}

export const feedDays = async () => (await feed()).days;
