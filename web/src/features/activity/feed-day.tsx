import type { FeedItem } from "@/lib/feed";
import { feedKey } from "@/lib/seen";
import { FeedRow } from "./feed-row";

/** "Mon 21 Dec" */
function dayLabel(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
}

/** A day on /activity. A div, not a section: thirty date landmarks would bury the page's real ones. */
export function FeedDay({
  date,
  items,
  fresh,
  ...place
}: {
  date: string;
  items: FeedItem[];
  /** what is new to this browser; the page's own HTML is marked by lib/seen.ts instead */
  fresh?: string[];
  /** part of the page's HTML */
  "data-first"?: true;
  /** the rest of a day that began in the step before */
  "data-rest"?: true;
}) {
  return (
    <div className="px-fd-day" {...place}>
      <h3>
        <time dateTime={date}>{dayLabel(date)}</time>
      </h3>
      <ul className="px-fd">
        {items.map((e) => (
          <FeedRow
            key={e.id}
            e={e}
            date={false}
            fresh={fresh?.includes(feedKey(e))}
          />
        ))}
      </ul>
    </div>
  );
}
