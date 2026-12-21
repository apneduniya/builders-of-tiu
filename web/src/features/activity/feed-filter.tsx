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
  return (
    <fieldset className="px-fd-chips">
      <legend className="px-sr">Show</legend>
      <button
        type="button"
        data-k=""
        className={kind ? "px-chip" : "px-chip on"}
        aria-pressed={!kind}
        onClick={() => onSelect?.(null)}
      >
        All
      </button>
      {KINDS.filter((k) => counts[k] > 0 || k === kind).map((k) => (
        <button
          key={k}
          type="button"
          data-k={k}
          className={kind === k ? "px-chip on" : "px-chip"}
          aria-pressed={kind === k}
          onClick={() => onSelect?.(kind === k ? null : k)}
        >
          {LABEL[k]}
          <span className="px-fd-n">{counts[k]}</span>
        </button>
      ))}
    </fieldset>
  );
}
