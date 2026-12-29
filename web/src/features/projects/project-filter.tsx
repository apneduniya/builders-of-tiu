"use client";

import { type Tag, tagKey, tagName } from "@pipeline/submitted";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { useState } from "react";
import { PartMark } from "@/components/pixel/part-mark";
import { PixelSprite } from "@/components/pixel/sprite";
import { KIND_PART } from "./kind-part";

/** Tags shown before anyone asks for the rest: with "All" and the button they fill one line. */
const FIRST = 6;

/** A tag some project has, and how many do. */
export type Count = Tag & { n: number };

/**
 * Browse the gallery by what a project is for: the Activity page's switches. A choice hides the rest with one CSS rule, so
 * every project is in the page for search engines. ?for=health can be shared.
 */
export function ProjectFilter({ counts }: { counts: Count[] }) {
  const [pick, setPick] = useQueryState(
    "for",
    parseAsStringLiteral(counts.map(tagKey)),
  );
  return (
    <>
      {/* one of the keys above, which are only letters, digits and dashes (tagKey) */}
      {pick && (
        <style>{`#project-list > :not([data-kind="${pick}"]) { display: none }`}</style>
      )}
      <ProjectChips
        counts={counts}
        pick={pick}
        onSelect={(k) => void setPick(k)}
      />
    </>
  );
}

/** Also drawn without onSelect, until the page's script arrives. */
export function ProjectChips({
  counts,
  pick,
  onSelect,
}: {
  counts: Count[];
  pick: string | null;
  onSelect?: (key: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  // a button that brings one more is no shorter than the one it hides
  const few = !open && counts.length > FIRST + 1;
  const shown = few
    ? counts.filter((c, i) => i < FIRST || tagKey(c) === pick)
    : counts;
  const chip = (key: string | null, label: string, n: number, t?: Tag) => (
    <button
      key={key ?? "all"}
      type="button"
      className={pick === key ? "px-chip on" : "px-chip"}
      aria-pressed={pick === key}
      onClick={onSelect && (() => onSelect(pick === key ? null : key))}
    >
      {t && <PartMark part={KIND_PART[t.kind]} size={18} />}
      {label}
      <span className="px-fd-n">{n}</span>
    </button>
  );
  return (
    <fieldset className="px-fd-chips px-pj-chips" data-open={open || undefined}>
      <legend className="px-sr">Show projects for</legend>
      {chip(
        null,
        "All",
        counts.reduce((sum, c) => sum + c.n, 0),
      )}
      {shown.map((c) => chip(tagKey(c), tagName(c), c.n, c))}
      {counts.length > FIRST + 1 && (
        <button
          type="button"
          className="px-chip more"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? "Fewer" : `${counts.length - shown.length} more`}
          <PixelSprite name="chevron" size={12} />
        </button>
      )}
    </fieldset>
  );
}
