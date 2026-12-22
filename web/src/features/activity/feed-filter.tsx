"use client";

import { parseAsStringLiteral, useQueryState } from "nuqs";
import { useEffect } from "react";
import { FEED_KINDS, KIND_EMPTY, KIND_LABEL, type Kind } from "./kinds";

const KINDS = FEED_KINDS;
const LABEL = KIND_LABEL;
const EMPTY = KIND_EMPTY;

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
  const [kind, setKind] = useQueryState(
    "kind",
    parseAsStringLiteral(KINDS).withOptions({ history: "replace" }),
  );
  useEffect(() => {
    const list = document.getElementById("feed-list");
    if (!list) return;
    if (kind) list.dataset.filter = kind;
    else delete list.dataset.filter;
  }, [kind]);
  return (
    <>
      <FeedChips counts={counts} kind={kind} onSelect={setKind} />
      {kind && rows[kind] === 0 && <p className="px-fd-empty">{EMPTY[kind]}</p>}
    </>
  );
}

/** The chip row. Also rendered without onSelect as the static fallback, before the page's script loads. */
export function FeedChips({
  counts,
  kind,
  onSelect,
}: {
  counts: Record<Kind, number>;
  kind: Kind | null;
  onSelect?: (k: Kind | null) => void;
}) {
  // Before the page's script loads (the static fallback), chips are plain links to ?kind=, so a tap still filters:
  // the page reloads filtered (the early script in page.tsx). After it loads, buttons filter in place.
  // a render function, not a component: a component defined here would remount on every render and drop focus
  const chip = (k: Kind | null, children: React.ReactNode) => {
    const on = kind === k;
    const className = on ? "px-chip on" : "px-chip";
    if (!onSelect)
      return (
        <a
          key={k ?? "all"}
          href={k ? `?kind=${k}` : "./"}
          data-k={k ?? ""}
          className={className}
          aria-current={on || undefined}
        >
          {children}
        </a>
      );
    return (
      <button
        key={k ?? "all"}
        type="button"
        data-k={k ?? ""}
        className={className}
        aria-pressed={on}
        onClick={() => onSelect(k === null || on ? null : k)}
      >
        {children}
      </button>
    );
  };
  return (
    <fieldset className="px-fd-chips">
      <legend className="px-sr">Show</legend>
      {chip(null, "All")}
      {KINDS.filter((k) => counts[k] > 0 || k === kind).map((k) =>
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
