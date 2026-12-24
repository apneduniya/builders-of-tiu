"use client";

import { parseAsStringLiteral, useQueryState } from "nuqs";
import { useEffect, useLayoutEffect, useState } from "react";
import { keysOnPage, markRows, openFeed, SEEN, VISIT_MS } from "@/lib/seen";
import { usePage } from "@/lib/store";
import { FEED_KINDS, KIND_EMPTY, KIND_LABEL, type Kind } from "./kinds";

const KINDS = FEED_KINDS;
const LABEL = KIND_LABEL;
const EMPTY = KIND_EMPTY;

/** A kind, or "new": what this browser hasn't been shown yet (lib/seen.ts). */
type Pick = Kind | "new";
const PICKS = [...KINDS, "new"] as const satisfies readonly Pick[];

/**
 * Kind chips for /activity. The rows are all in the HTML; the chosen kind goes on the list as data-filter and
 * CSS hides the rest (activity.css), so filtering costs no re-render and the URL (?kind=pr) can be shared.
 */
export function FeedFilter({
  counts,
  rows,
}: {
  counts: Record<Kind, number>;
  rows: Record<Kind, number>;
}) {
  const [asked, setPick] = useQueryState(
    "kind",
    parseAsStringLiteral(PICKS).withOptions({ history: "replace" }),
  );
  // what is new to this browser; null until the list has been read. The early scripts (page.tsx) have marked it already
  // on a full load; opening the feed twice in one visit gives the same answer, so arriving by a link and hydrating need
  // no separate path. A layout effect: these chips replace the static ones, and "New to you" must not blink in between.
  const [fresh, setFresh] = useState<number | null>(null);
  useLayoutEffect(() => {
    const marks = openFeed(keysOnPage(), SEEN, VISIT_MS, Date.now());
    markRows(marks);
    setFresh(marks.length);
    usePage.setState({ feedNews: 0 });
  }, []);
  // an old or shared ?kind=new, with nothing new here, is the whole list
  const pick = asked === "new" && fresh === 0 ? null : asked;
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
        fresh={fresh ?? 0}
        onSelect={setPick}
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
}: {
  counts: Record<Kind, number>;
  pick: Pick | null;
  /** events new to this browser; the choice shows only when there are some */
  fresh?: number;
  onSelect?: (k: Pick | null) => void;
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
    <fieldset className="px-fd-chips">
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
