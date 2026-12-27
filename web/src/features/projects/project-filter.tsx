"use client";

import { type Tag, tagKey, tagName } from "@pipeline/submitted";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { PartMark } from "@/components/pixel/part-mark";
import { KIND_PART } from "./kind-part";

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
    <fieldset className="px-fd-chips px-pj-chips">
      <legend className="px-sr">Show projects for</legend>
      {chip(
        null,
        "All",
        counts.reduce((sum, c) => sum + c.n, 0),
      )}
      {counts.map((c) => chip(tagKey(c), tagName(c), c.n, c))}
    </fieldset>
  );
}
