"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useLayoutEffect } from "react";
import { feedQuery } from "@/lib/query";
import { markRows, openFeed, SEEN, VISIT_MS } from "@/lib/seen";
import { usePage } from "@/lib/store";
import { FEED_KINDS, KIND_EMPTY, KIND_LABEL, type Kind } from "./kinds";
import { type Pick, useFeedView } from "./use-feed-view";

const KINDS = FEED_KINDS;
const LABEL = KIND_LABEL;
const EMPTY = KIND_EMPTY;

/**
 * Kind chips for /activity. The chosen kind goes on the list as data-filter, and CSS hides the other rows of the HTML in
 * the same frame (activity.css); feed-more.tsx adds the ones further down the list. The URL (?kind=pr) can be shared.
 */
export function FeedFilter({
  counts,
  rows,
  keys,
}: {
  counts: Record<Kind, number>;
  rows: Record<Kind, number>;
  /** every update in the feed, on the page or not (lib/seen.ts) */
  keys: string[];
}) {
  const { pick, fresh, setPick } = useFeedView();
  const client = useQueryClient();
  // what is new to this browser; null until the list has been read. The early scripts (page.tsx) have marked it already
  // on a full load; opening the feed twice in one visit gives the same answer, so arriving by a link and hydrating need
  // no separate path. A layout effect: these chips replace the static ones, and "New to you" must not blink in between.
  useLayoutEffect(() => {
    const marks = openFeed(keys, SEEN, VISIT_MS, Date.now());
    markRows(marks);
    usePage.setState({ feedNews: 0, feedFresh: marks });
  }, [keys]);
  useEffect(() => {
    const list = document.getElementById("feed-list");
    if (!list) return;
    if (pick) list.dataset.filter = pick;
    else delete list.dataset.filter;
  }, [pick]);
  return (
    <>
      <FeedChips
        counts={counts}
        pick={pick}
        fresh={fresh?.length ?? 0}
        onSelect={setPick}
        // a filter needs the whole list, so it is asked for as a finger or a pointer arrives
        onNear={() => void client.prefetchQuery(feedQuery)}
      />
      {pick && pick !== "new" && rows[pick] === 0 && (
        <p className="px-fd-empty">{EMPTY[pick]}</p>
      )}
    </>
  );
}

/** The chip row. Also rendered without onSelect as the static fallback, before the page's script loads. */
export function FeedChips({
  counts,
  pick,
  fresh = 0,
  onSelect,
  onNear,
}: {
  counts: Record<Kind, number>;
  pick: Pick | null;
  /** events new to this browser; the choice shows only when there are some */
  fresh?: number;
  onSelect?: (k: Pick | null) => void;
  onNear?: () => void;
}) {
  // Before the page's script loads (the static fallback), chips are plain links to ?kind=, so a tap still filters:
  // the page reloads filtered (the early script in page.tsx). After it loads, buttons filter in place.
  // a render function, not a component: a component defined here would remount on every render and drop focus
  const chip = (k: Pick | null, children: React.ReactNode) => {
    const on = pick === k;
    // the early script shows "New to you" and writes its count before React arrives
    const own =
      k === "new"
        ? {
            "data-fresh": "",
            hidden: !fresh,
            suppressHydrationWarning: true,
          }
        : {};
    const shared = {
      "data-k": k ?? "",
      className: on ? "px-chip on" : "px-chip",
      ...own,
    };
    if (!onSelect)
      return (
        <a
          key={k ?? "all"}
          href={k ? `?kind=${k}` : "./"}
          aria-current={on || undefined}
          {...shared}
        >
          {children}
        </a>
      );
    return (
      <button
        key={k ?? "all"}
        type="button"
        aria-pressed={on}
        onClick={() => onSelect(k === null || on ? null : k)}
        {...shared}
      >
        {children}
      </button>
    );
  };
  return (
    <fieldset className="px-fd-chips" onPointerEnter={onNear}>
      <legend className="px-sr">Show</legend>
      {chip(null, "All")}
      {chip(
        "new",
        <>
          <i aria-hidden />
          New to you
          <span className="px-fd-n" suppressHydrationWarning>
            {fresh}
          </span>
        </>,
      )}
      {KINDS.filter((k) => counts[k] > 0 || k === pick).map((k) =>
        chip(
          k,
          <>
            {LABEL[k]}
            <span className="px-fd-n">{counts[k]}</span>
          </>,
        ),
      )}
    </fieldset>
  );
}
