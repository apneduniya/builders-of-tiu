import { LevelEmblem } from "@/components/pixel/emblem";
import { PixelMark } from "@/components/pixel/mark";
import { PartIcon } from "@/components/pixel/part-icon";
import {
  Timeline,
  TimelineDescription,
  TimelineItem,
  TimelineMarker,
  TimelineTime,
  TimelineTitle,
} from "@/components/site/timeline";
import { ClaimedTick } from "@/features/claim/claimed-tick";
import type { FeedItem } from "@/lib/feed";
import type { Level } from "@/lib/types";
import { Action, Links, sentence, shortDay } from "./feed-row";
import { ShareEvent } from "./share-event";

const PART = {
  pr: "outside",
  shipped: "shipping",
  started: "projects",
  stars: "impact",
} as const;

/** What kind of moment it was, in the colour icon the rest of the site uses for it. */
function Marker({ e }: { e: FeedItem }) {
  if (e.kind === "level")
    return <LevelEmblem level={e.level as Level} size={16} />;
  if (e.kind === "leetcode") return <PixelMark name="leetcode" size={18} />;
  if (e.kind === "claimed") return <ClaimedTick size={18} />;
  return <PartIcon part={PART[e.kind]} size={18} />;
}

/** The latest things one person did, newest first, down to when they joined GitHub. */
export function PersonTimeline({
  events,
  joined,
}: {
  events: FeedItem[];
  /** "4 years", from the age of the account; null when GitHub isn't linked */
  joined: string | null;
}) {
  return (
    <Timeline label="recent activity, newest first">
      {events.map((e) => (
        <TimelineItem key={e.id}>
          <TimelineMarker>
            <Marker e={e} />
          </TimelineMarker>
          <TimelineTitle>
            <Action e={e} />
          </TimelineTitle>
          <TimelineTime dateTime={e.date}>{shortDay(e.date)}</TimelineTime>
          <ShareEvent person={e.person} id={e.id} text={sentence(e, false)} />
          <TimelineDescription>
            {/* a PR's title is its link's label, so it isn't said twice */}
            {e.kind !== "pr" && e.text && (
              <div className="px-fd-text">{e.text}</div>
            )}
            <Links e={e} />
          </TimelineDescription>
        </TimelineItem>
      ))}
      {joined && (
        <TimelineItem start>
          <TimelineMarker>
            <PixelMark name="github" size={18} />
          </TimelineMarker>
          <TimelineTitle>Joined GitHub {joined} ago</TimelineTitle>
        </TimelineItem>
      )}
    </Timeline>
  );
}
