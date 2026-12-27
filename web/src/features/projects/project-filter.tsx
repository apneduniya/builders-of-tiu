"use client";

import { parseAsStringLiteral, useQueryState } from "nuqs";
import { useEffect } from "react";
import type { PART_ANIM } from "@/components/pixel/anim-parts";
import { PartMark } from "@/components/pixel/part-mark";
import { PROJECT_KINDS, type ProjectKind } from "@/lib/project-pages";

const KINDS = Object.keys(PROJECT_KINDS) as ProjectKind[];
/** A thing you know each one by (design/emblems/parts.py). "All" is no kind, so it has none. */
const ICON: Record<ProjectKind, keyof typeof PART_ANIM> = {
  tools: "wrench",
  health: "heart",
  money: "coin",
  daily: "house",
  public: "civic",
  study: "book", // the cap is ink, and is lost on the chosen switch
  fun: "pad",
};
type Counts = Record<ProjectKind, number>;

/**
 * Browse the gallery by what a project is for: the Activity page's switches. The choice goes on the list as data-filter and
 * CSS hides the rest (projects.css), so every project is in the page for search engines. ?for=health can be shared.
 */
export function ProjectFilter({ counts }: { counts: Counts }) {
  const [pick, setPick] = useQueryState("for", parseAsStringLiteral(KINDS));
  useEffect(() => {
    const list = document.getElementById("project-list");
    if (!list) return;
    if (pick) list.dataset.filter = pick;
    else delete list.dataset.filter;
  }, [pick]);
  return (
    <ProjectChips
      counts={counts}
      pick={pick}
      onSelect={(k) => void setPick(k)}
    />
  );
}

/** Also drawn without onSelect, until the page's script arrives. */
export function ProjectChips({
  counts,
  pick,
  onSelect,
}: {
  counts: Counts;
  pick: ProjectKind | null;
  onSelect?: (k: ProjectKind | null) => void;
}) {
  const all = KINDS.reduce((sum, k) => sum + counts[k], 0);
  const chip = (k: ProjectKind | null, label: string, n: number) => (
    <button
      key={label}
      type="button"
      className={pick === k ? "px-chip on" : "px-chip"}
      aria-pressed={pick === k}
      onClick={onSelect && (() => onSelect(pick === k ? null : k))}
    >
      {k && <PartMark part={ICON[k]} size={18} />}
      {label}
      <span className="px-fd-n">{n}</span>
    </button>
  );
  return (
    <fieldset className="px-fd-chips px-pj-chips">
      <legend className="px-sr">Show projects for</legend>
      {chip(null, "All", all)}
      {KINDS.filter((k) => counts[k] > 0).map((k) =>
        chip(k, PROJECT_KINDS[k], counts[k]),
      )}
    </fieldset>
  );
}
