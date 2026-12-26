"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import type { FeedItem } from "@/lib/feed";
import { byDay, restFrom, upTo } from "@/lib/feed-pages";
import { feedQuery } from "@/lib/query";
import { feedKey } from "@/lib/seen";
import { FeedDay } from "./feed-day";
import type { Kind } from "./kinds";
import { useFeedView } from "./use-feed-view";

/** Before the page's script loads, "more" is a plain link to the same list one step further, like the chips. */
export function FeedMoreStatic({ total }: { total: number }) {
  const on = upTo(total, 1);
  return (
    <div className="px-more">
      <p className="px-status">
        Showing {on} of {total} updates
      </p>
      <a className="px-btn" href="?steps=2">
        Show {upTo(total, 2) - on} more
      </a>
    </div>
  );
}

/**
 * The feed after the updates that came as HTML. The whole list is one file (app/feed.json), fetched shortly before the
 * button comes into view, so a press shows the next ones at once. A filter goes over the whole list too. The rows that
 * are there already stay as they are, filtered by CSS, and the missing ones follow: a row that is swapped for a copy of
 * itself loses the tap that was on its way to it.
 */
export function FeedMore({
  last,
  total,
  rows,
}: {
  /** the last update in the HTML: the rest begins after it */
  last: { key: string; date: string };
  total: number;
  /** updates of each kind in the whole list */
  rows: Record<Kind, number>;
}) {
  const { pick, steps, fresh, setSteps } = useFeedView();
  const client = useQueryClient();
  const [near, setNear] = useState(false);
  const opened = steps > 1 || pick !== null;
  const {
    data: all,
    isError,
    isFetching,
    refetch,
  } = useQuery({ ...feedQuery, enabled: near || opened });

  const picked = (e: FeedItem) =>
    !pick || (pick === "new" ? !!fresh?.includes(feedKey(e)) : e.kind === pick);
  const from = all ? restFrom(all.map(feedKey), last.key) : 0;
  const above = all?.slice(0, from).filter(picked) ?? [];
  const rest = all?.slice(from).filter(picked);
  const count = rest
    ? above.length + rest.length
    : pick === "new"
      ? (fresh?.length ?? 0)
      : pick
        ? rows[pick]
        : total;
  const on = upTo(count, steps);
  const more = upTo(count, Math.max(1, steps) + 1) - on;
  const shown = opened ? rest?.slice(0, Math.max(0, on - above.length)) : [];

  // the first of the new rows gets the focus, so a keyboard or a screen reader goes on from there
  const next = useRef<string | null>(null);
  useEffect(() => {
    if (!next.current || !shown?.length) return;
    document
      .querySelector<HTMLElement>(
        `#feed-list [data-key="${CSS.escape(next.current)}"] .px-fd-who`,
      )
      ?.focus({ preventScroll: true });
    next.current = null;
  }, [shown]);

  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!end.current || near) return;
    const soon = new IntersectionObserver(
      ([e]) => e?.isIntersecting && setNear(true),
      { rootMargin: "1000px" },
    );
    soon.observe(end.current);
    return () => soon.disconnect();
  }, [near]);

  if (!shown) {
    const failed = isError && !isFetching;
    return (
      <div className="px-more">
        <output className="px-status">
          {failed ? "Couldn't load the rest of the feed." : "Loading the rest…"}
        </output>
        {failed && (
          <button type="button" className="px-btn" onClick={() => refetch()}>
            Try again
          </button>
        )}
      </div>
    );
  }
  return (
    <>
      {byDay(shown).map((d) => (
        <FeedDay
          key={d.date}
          {...d}
          fresh={fresh ?? []}
          // its date is said already, if any row of that day is showing above
          data-rest={
            (d.date === last.date && above.at(-1)?.date === d.date) || undefined
          }
        />
      ))}
      {more > 0 && (
        <div ref={end} className="px-more">
          <p className="px-status" aria-live="polite">
            Showing {on} of {count} updates
          </p>
          <button
            type="button"
            className="px-btn"
            onPointerEnter={() => void client.prefetchQuery(feedQuery)}
            onClick={() => {
              const first = rest?.[on - above.length];
              next.current = first ? feedKey(first) : null;
              setSteps(Math.max(1, steps) + 1);
            }}
          >
            Show {more} more
          </button>
        </div>
      )}
    </>
  );
}
